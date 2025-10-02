import { forwardRef, Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { RatingsFactory } from "./factory/Ratings.factory";
import { ChessGameMode } from "../types/model/ChessGame.model";
import { DLM } from "../modules/DistributedLock.module";
import { CacheClient } from "../modules/CacheClient.module";
import { LeaderboardEntryDTO } from "../model/cache/Leaderboard.cachemodel";
import { EventQueueDispatcher } from "../modules/events/EventQueueDispatcher.module";
import { CacheQueueStorageAdapter } from "../modules/events/adapters/Cache.QueueStorageAdapter";
import { RatingShiftEventType } from "../types/events/event_types/Rating.event";
import { randomUUID } from "crypto";
import { IRatingEntry } from "../types/model/Ratings.model";
import { RatingUpdatesMessaging } from "./events/Rating.events";
import { getStartOfMonth, getStartOfWeek } from "../modules/helpers/Time.helpers";
import { UsersFactory } from "./factory/Users.factory";
import { DISPATCH_OPPONENT_RATING_SHIFT_GAMEMODES, GROUP_RATING_VALUES } from "../constants/Ratings.constants";
import { ChessGamesFactory } from "./factory/ChessGames.factory";
import { ProfileDataProvider } from "./ProfileData.provider";
import { IExtendedProfile } from "../types/model/Profile.model";

const DEFAULT_CACHE_TTL = 300; // 5 min
const LEADERBOARD_TOP_POSITIONS_LIST_LEN = 100;
const LEADERBOARD_CACHE_UPDATE_INTERVAL = 30_000; // 30s

const getLeaderboardCacheKey = (type: string, page: number) => `lb_cache:${type}:${page}`

type BoardLoader = (page: number) => Promise<Omit<LeaderboardEntryDTO, 'position'>[]>
type PlayerBoardPositionLoader = (userId: number) => Promise<{ position: number, entry?: Omit<IRatingEntry, 'mode'> }>
type Leaderboard = (LeaderboardEntryDTO & { extended_profile: IExtendedProfile })[]

@Injectable()
export class LeaderboardsProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private ratings: RatingsFactory
    private users: UsersFactory
    private games: ChessGamesFactory
    private cache: CacheClient
    private event_dispatcher: EventQueueDispatcher
    private msg : RatingUpdatesMessaging
    private msg_unsub?: () => void

    constructor(
        private readonly profiles: ProfileDataProvider
    ){
        this.ratings = new RatingsFactory()
        this.users = new UsersFactory()
        this.games = new ChessGamesFactory()
        this.cache = new CacheClient()
        this.event_dispatcher = new EventQueueDispatcher(new CacheQueueStorageAdapter())
        this.msg = new RatingUpdatesMessaging()
    }

    async onApplicationBootstrap() {
        await Promise.all([
            this.ratings.init(),
            this.users.init(),
            this.games.init()
        ])
        this.initRatingShiftTriggers()
    }

    async onApplicationShutdown(signal?: string) {
        if(this.msg_unsub) this.msg_unsub()
        await Promise.all([
            this.ratings.destroy(),
            this.users.destroy(),
            this.games.destroy()
        ])
    }

    private initRatingShiftTriggers(){

        const sub = this.msg.subscribe(async msg => {

            const { userId, gameId, mode, value, stars } = msg

            await this.updateRating(userId, gameId, mode, value, stars)

        })

        this.msg_unsub = () => sub.unsubscribe()

    }

    private async acquireCachedBoard(
        type: string,
        page: number = 0,
        playerPosition?: {
            loader: PlayerBoardPositionLoader,
            userId: number
        }
    ): Promise<Leaderboard> {

        const key = getLeaderboardCacheKey(type, page)

        let cached = await this.cache.get<Leaderboard>(key)

        if(!cached) cached = []

        const result : Leaderboard = cached

        if(playerPosition && !result.find(e => e.userId == playerPosition.userId)) {

            const { position, entry } = await playerPosition.loader(playerPosition.userId),
                profile = await this.profiles.getProfile(playerPosition.userId),
                [extended] = await this.profiles.getExtendedProfiles([profile])

            if(position && entry) result.push({
                ...entry, position, extended_profile: extended, highlight: true
            })

        } else if(playerPosition) result.map(e => { if(e.userId == playerPosition.userId) e.highlight = true })

        return result

    }

    async getWeeklyBoard(page: number = 0, userId?: number) {

        const periodStart = getStartOfWeek(Date.now())

        return await this.acquireCachedBoard('weekly', page, 
            userId ? {
                userId, loader: async () => await this.ratings.getPositionTimed(userId, periodStart)
            } : undefined
        )

    }

    async getMontlyBoard(page: number = 0, userId?: number) {
        
        const periodStart = getStartOfMonth(Date.now())

        return await this.acquireCachedBoard('monthly', page, 
            userId ? {
                userId, loader: async () => await this.ratings.getPositionTimed(userId, periodStart)
            } : undefined
        )

    }

    async getWorldBoard(page: number, userId?: number) {

        return await this.acquireCachedBoard('composite', page, 
            userId ? {
                userId, loader: async () => await this.ratings.getPositionComposite(userId)
            } : undefined
        )

    }

    async flushLeaderboardCache(type: string, page: number = 0) {

        const key = `lbcache:${type}:${page}`,
            lock = await DLM.acquire([key])

        try {

            const cached = await this.cache.get(key)
            if(cached) await this.cache.del(key)

        } finally { await DLM.release(lock) }
        
    }

    async getRatingStats(userId: number, timestamp: number){

        return await this.ratings.getCompositeStatEntriesFromPeriod(userId, timestamp)

    }

    private async groupRatingValues(entry: IRatingEntry){

        const group = GROUP_RATING_VALUES.find(g => g.indexOf(entry.mode) != -1)
        if(group) {
            const others = await Promise.all(
                group.filter(mode => mode != entry.mode)
                .map(async mode => {
                    return await this.ratings.getRatingEntry(entry.userId, mode)
                })
            )
            others.map(r => entry.value += r.value)
        }
        return entry

    }

    private createRatingShiftEvent(
        userId: number,
        gameId: number,
        mode: ChessGameMode,
        entry: IRatingEntry,
        shift: number,
        stars: number
    ) {

        const evt : RatingShiftEventType = {
            type: 'rating_shift',
            id: randomUUID(),
            data: {
                gameId, userId, mode, from: entry.value - shift, to: entry.value, stars
            }
        }

        return evt

    }

    private createOpponentRatingShiftEvent(
        userId: number,
        gameId: number,
        mode: ChessGameMode,
        entry: IRatingEntry,
        shift: number,
        stars: number
    ) {

        const evt : RatingShiftEventType = {
            type: 'opponent_rating_shift',
            id: randomUUID(),
            data: {
                gameId, userId, mode, from: entry.value - shift, to: entry.value, stars
            }
        }

        return evt

    }

    async updateRating(userId: number, gameId: number, mode: ChessGameMode, shift: number, stars: number = 0){

        const lock = await DLM.acquire([`rating:${userId}:${mode}`])

        let entry: IRatingEntry, safeShift: number

        try {

            const [resultEntry, actualShift] = await this.ratings.updateRatingEntry(userId, mode, shift)
            entry = resultEntry
            safeShift = actualShift

        } finally { await DLM.release(lock) }

        if(entry) {

            entry = await this.groupRatingValues(entry)

            this.event_dispatcher.dispatch(userId.toString(), [
                this.createRatingShiftEvent(userId, gameId, mode, entry, safeShift, stars)
            ])

            if(DISPATCH_OPPONENT_RATING_SHIFT_GAMEMODES.indexOf(mode) != -1) {

                const opponent = (await this.games.getPlayersOfGame(gameId))
                    .find(p => p.userId != userId)

                if(opponent) {

                    this.event_dispatcher.dispatch(opponent.userId.toString(), [
                        this.createOpponentRatingShiftEvent(userId, gameId, mode, entry, safeShift, stars)
                    ])

                }

            }

        }

    }

    async getTotalRating(userId: number) {

        return await this.ratings.getTotalRating(userId)

    }

    async flushEntries(userId: number, mode?: ChessGameMode) {

        return await this.ratings.flushEntries(userId, mode)

    }

}

@Injectable()
export class LeaderboardRollingComposer
implements OnApplicationBootstrap, OnApplicationShutdown {

    private ratings: RatingsFactory
    private cache: CacheClient
    private active: boolean

    constructor(
        private readonly profiles: ProfileDataProvider
    ){
        this.ratings = new RatingsFactory()
        this.cache = new CacheClient()
        this.active = true
    }

    async onApplicationBootstrap() {
        
        await Promise.all([
            this.ratings.init()
        ])
        this.active = true
        this.procBoardsCacheWarmup()

    }

    async onApplicationShutdown(signal?: string) {
        
        this.active = false
        //TODO: async-lock
        await Promise.all([
            this.ratings.destroy()
        ])

    }

    async procBoardsCacheWarmup() {

        await Promise.all([
            this.warmupBoardCache('weekly', 0, this.weeklyBoardLoader),
            this.warmupBoardCache('monthly', 0, this.montlyBoardLoader),
            this.warmupBoardCache('composite', 0, this.compositeBoardLoader)
        ])

        console.log('Leaderboard cache warmed up')

        if(this.active) setTimeout(() => {
            this.procBoardsCacheWarmup()
        }, LEADERBOARD_CACHE_UPDATE_INTERVAL)

    }

    private weeklyBoardLoader: BoardLoader = async(page) => await this.ratings.getTimedBoard(
        getStartOfWeek(Date.now()),
        LEADERBOARD_TOP_POSITIONS_LIST_LEN,
        page * LEADERBOARD_TOP_POSITIONS_LIST_LEN
    )

    private montlyBoardLoader: BoardLoader = async(page) => await this.ratings.getTimedBoard(
        getStartOfMonth(Date.now()),
        LEADERBOARD_TOP_POSITIONS_LIST_LEN,
        page * LEADERBOARD_TOP_POSITIONS_LIST_LEN
    )

    private compositeBoardLoader: BoardLoader = async(page) => await this.ratings.getCompositeBoard(
        LEADERBOARD_TOP_POSITIONS_LIST_LEN,
        page * LEADERBOARD_TOP_POSITIONS_LIST_LEN
    )

    private async warmupBoardCache(type: string, page: number, loader: BoardLoader) {

        const key = getLeaderboardCacheKey(type, page),
            board = await this.getLeaderboard(page, loader.bind(this)),
            profiles = await this.profiles.getProfilesByIds(board.map(e => e.userId)),
            extended = await this.profiles.getExtendedProfiles(profiles),
            result : Leaderboard = board.map((e, idx) => {

                return {
                    ...e,
                    position: idx + 1,
                    value: e.value > 0 ? e.value : 0,
                    extended_profile: extended.find(p => p.profile.userId == e.userId)!
                }

            })

        await this.cache.set(key, result, DEFAULT_CACHE_TTL)

    }

    private async getLeaderboard(
        page: number,
        loader: BoardLoader
    ) {

        return await loader(page)

    }

}