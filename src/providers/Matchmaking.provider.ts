import { forwardRef, Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ChessGameFlow } from "./hooks/GameFlow.hooks";
import { IChessGameMove } from "../types/model/ChessGameMoves.model";
import { CacheClient } from "../modules/CacheClient.module";
import { Subject } from "rxjs";
import { RatingsFactory } from "./factory/Ratings.factory";
import { GameFlowHandlersProvider } from "./GameFlowHandlers.provider";
import { EventQueueDispatcher } from "../modules/events/EventQueueDispatcher.module";
import { CacheQueueStorageAdapter } from "../modules/events/adapters/Cache.QueueStorageAdapter";
import { PaywallProvider } from "./Paywall.provider";
import { PaywallPermissionError } from "../types/model/Paywall.model";
import { getStartOfDay, getTimeUntilEndOfDay } from "../modules/helpers/Time.helpers";
import { MatchmakingFinishResultMessaging } from "./events/Matchmaking.events";
import './events/bridge/MatchmakingGameRatings.events'
import { GameClockHandlersProvider } from "./GameClockHandlers.provider";
import { WrongMoveError } from "../types/errors/WrongMove.errors";
import { ChessGameFinishResult } from "../types/events/event_types/GameFinished.event";
import { RequestLimitError } from "../types/errors/RequestLimit.errors";
import { AchievementsProgressDispatcher } from "./Achievements.provider";
import { ClockIncreasePerMove } from "../constants/ClocksControl.constants";
import { ServiceMessaging } from "../modules/events/mq/ServiceMessaging.module";
import { getMinMovesForNonInterruptedGame } from "../constants/GamesListing.constants";
import { AppMetricsDispatcher } from "./MetricsCollector.provider";;
import { FENtoTurnSide } from "../modules/helpers/chess/FENToBoard.helpers";
import { Move } from "chess-js";
import { StartPositionFEN } from "../constants/Board.constants";
import { UCItoSANmove } from "../modules/helpers/chess/Notations.helpers";
import { ExtendedChessValidator } from "../modules/helpers/chess/ExtendedChessValidator";

const validator = new ExtendedChessValidator();

// players with less of a rating value difference than devation_step * current_step will be automatically resolved (match found)
const RATING_DIFF_DEVIATION_PER_STEP = 100

const getRatingDiffStepIncrPeriod = () => 
    !process.env.DEBUG_DELAYED_ACTIONS
    ? 10_000 // 10s
    : 100 // 100ms for testing/debugging

const DEFAULT_QUEUE_PROCESSING_ENTRIES_PER_STEP = 200; // match seek entries per queue resolution step

const getAfterMoveClockIncrease = () => 
    !process.env.DEBUG_DELAYED_ACTIONS
    ? ClockIncreasePerMove.online
    : 200 // 200 msec for testing/debugging

const getSeekerDataTTL = () => 
    !process.env.DEBUG_DELAYED_ACTIONS
    ? 12 * 3600 // 12 hours
    : 30 // 30sec for testing/debugging

const MAX_DAILY_GAMES_BEFORE_PAYWALL = 0

const INTERRUPTED_GAMES_BEFORE_SEEK_LOCK = 3
const INTERRUPTED_GAMES_BEFORE_SEEK_LOCK_INTERVAL = 60_000 // 1min
const INTERRUPTED_GAMES_SEEK_LOCK_PERIOD = 900_000 // 15 min

type MatchSeekEntry = { uid: number; r: number, iat: number, wr?: number }

type MatchSeekResultSignal = { gameId: number, cancel?: boolean }

@Injectable()
export class MatchmakingProvider implements OnApplicationBootstrap, OnApplicationShutdown {

    private ratings: RatingsFactory
    private cache: CacheClient
    private mmfinish_msg: MatchmakingFinishResultMessaging
    private event_dispatcher: EventQueueDispatcher
    private awards: AchievementsProgressDispatcher
    private metrics: AppMetricsDispatcher
    private mq: ServiceMessaging
    private mq_unsub?: () => Promise<unknown>

    constructor(
        private readonly games: GameFlowHandlersProvider,
        private readonly clocks: GameClockHandlersProvider,
        private readonly paywall: PaywallProvider,
    ){
        this.ratings = new RatingsFactory()
        this.cache = new CacheClient()
        this.mmfinish_msg = new MatchmakingFinishResultMessaging()
        this.event_dispatcher = new EventQueueDispatcher(
            new CacheQueueStorageAdapter(false)
        )
        this.awards = new AchievementsProgressDispatcher()
        this.mq = new ServiceMessaging()
        this.metrics = new AppMetricsDispatcher()
        this.setupPaywall()
    }

    private setupPaywall(){

        this.paywall.setup('mmseek', /^xc(hess)?_*/, async (userId) => {
            
            const played = await this.games.games.getFinishedGamesCountByMode(+userId, 'online', false, getStartOfDay(Date.now()))
            if(played >= MAX_DAILY_GAMES_BEFORE_PAYWALL) return {
                limited: true, retryIn: getTimeUntilEndOfDay(Date.now())
            }

            return { limited: false }

        })

    }

    async onApplicationBootstrap() {
        await this.ratings.init()
        await this.event_dispatcher.init()
        this.clocks.registerClockTimeoutHandler('online', (gameId, winnerId, loserId) => {
            this.mmfinish_msg.send({
                gameId, userId: winnerId, result: 'win'
            })
            this.mmfinish_msg.send({
                gameId, userId: loserId, result: 'loss'
            })
        })
        this.registerGameFlowHandlers()
        this.mq_unsub = await this.mq.subscribeToQueue('mm_gamefound', this.onMatchmakingGameFound.bind(this), 'mm_gamefound_dlq')
    }

    async onApplicationShutdown(signal?: string) {
        if(this.mq_unsub) await this.mq_unsub()
        await this.event_dispatcher.shutdown()
        await this.ratings.destroy()
    }

    private async onMatchmakingGameFound(msg: { users: [u1: number, u2: number], ratings: [u1r: number, u2r: number] }){

        const { users, ratings } = msg
        const gameId = await this.createMatchmakingGame(users, ratings)
        await Promise.all(users.map(async uid => {
            await Promise.all([
                this.cache.publish<MatchSeekResultSignal>('mmseek:'+uid, { gameId }),
                this.removeFromQueue(uid)
            ])
        }))

    }

    async createMatchmakingGame(playerIds: [number, number], playerRatings: [number, number]) {
        const [p1, p2] = playerIds, [r1, r2] = playerRatings
        const game = await this.games.createGame('online', Math.round((r1 + r2) / 2)),
            p1ps = Math.random() > 0.5 ? 'w' : 'b',
            p2ps = p1ps == 'w' ? 'b' : 'w'
        await this.games.joinGame(game.id, p1, p1ps)
        await this.games.joinGame(game.id, p2, p2ps)
        return game.id
    }

    private async addToQueue(userId: number, rating: number, winrate: number){

        await this.cache.set<MatchSeekEntry>('mmseeker:'+userId, { r: rating, iat: Date.now(), uid: userId, wr: winrate }, getSeekerDataTTL())
        //TODO: return distributed lock over matchmaking queue?
        await this.cache.lrem('mmqueue', [userId])
        await this.cache.rpush('mmqueue', [userId])

    }

    private async onMatchmakingGameInterrupt(userId: number) {

        if(+process.env.MATCHMAKING_DISABLE_INTERRUPT_LOCK!) return;
        
        let cached = await this.cache.get<{ games: number, lastLeft: number }>('mm_seeklock:'+userId)
        if(!cached) cached = { games: 1, lastLeft: Date.now() }
        else {
            if(Date.now() - cached.lastLeft > INTERRUPTED_GAMES_BEFORE_SEEK_LOCK_INTERVAL) {
                cached = { games: 1, lastLeft: Date.now() }
            }
            else cached = { games: cached.games + 1, lastLeft: Date.now() }
        }
        await this.cache.set('mm_seeklock:'+userId, cached, Math.round(INTERRUPTED_GAMES_SEEK_LOCK_PERIOD / 1000))

    }

    private async getMatchmakingGamesInterruptedInfo(userId: number){

        const cached = await this.cache.get<{ games: number, lastLeft: number }>('mm_seeklock:'+userId)
        if(!cached) return { games: 0, lastLeft: Infinity }
        else return cached

    }

    async getPlayerWinrate(userId: number) : Promise<number> {

        const stat = await this.games.games.getPlayedGamesStats(userId, ['w', 'b'], ['online'], true)

        return (stat.won || stat.lost)
            ? (stat.won * 2 + stat.drawn) / ((stat.won + stat.lost + stat.drawn) * 2)
            : 0.5

    }

    public async checkInterruptLocks(userId: number) : Promise<number> {

        if(+process.env.MATCHMAKING_DISABLE_INTERRUPT_LOCK!) return 0

        const seekLock = await this.getMatchmakingGamesInterruptedInfo(userId)

        return seekLock.games >= INTERRUPTED_GAMES_BEFORE_SEEK_LOCK &&
                seekLock.lastLeft >= Date.now() - INTERRUPTED_GAMES_SEEK_LOCK_PERIOD
            ? (seekLock.lastLeft + INTERRUPTED_GAMES_SEEK_LOCK_PERIOD) - Date.now()
            : 0

    }

    public async checkPaywallLock(userId: number) : Promise<number> {

        if(+process.env.DISABLE_MATCHMAKING_PAYWALL!) return 0

        const permit = await this.paywall.hasAccess(userId.toString(), 'mmseek')

        return permit.limited ? permit.retryIn! : 0

    }

    public async findGame(userId: number) : Promise<Subject<MatchSeekResultSignal>> {

        const seekLock = await this.checkInterruptLocks(userId)

        if(seekLock) throw new RequestLimitError(
            'Matchmaking game seek is limited due to frequent game leaves',
            seekLock
        )

        const paywallLock = await this.checkPaywallLock(userId)

        if(paywallLock) throw new PaywallPermissionError(
            'Subscription required',
            paywallLock
        );

        const find : Subject<MatchSeekResultSignal> = new Subject()

        const activeGames = await this.games.countActiveGames(userId, ['online'])
        
        if(activeGames) {
            const unfinished = await this.games.listActiveGames(userId, ['online'])
            //throw new Error('Attempted to find matchmaking game while having anothe active game of same mode')
            const existing = unfinished[0]
            setImmediate(() => find.next({ gameId: existing.gameId }))
            return find
        }

        const iat = Date.now()

        const rating = await this.ratings.getRatingEntry(userId, 'online')

        const sub = await this.cache.subscribe<MatchSeekResultSignal>(
            'mmseek:'+userId,
            (result => {
                
                const m_type_time = 'match_seek_time',
                    m_type_cnt = 'match_seek_count',
                    m_subject = result.cancel ? 'cancelled' : 'found'
                this.metrics.hit(m_type_time+'_avg', m_subject, 'avg', Date.now() - iat)
                this.metrics.hit(m_type_time+'_max', m_subject, 'max', Date.now() - iat)
                this.metrics.hit(m_type_time+'_min', m_subject, 'min', Date.now() - iat)
                this.metrics.hit(m_type_cnt, m_subject, 'add', 1)

                find.next(result); sub.cancel()
                
            })
        )

        await this.addToQueue(userId, rating.value, await this.getPlayerWinrate(userId))

        return find

    }

    public async stopGameSeek(userId: number){

        await Promise.all([
            this.cache.publish('mmseek:'+userId, { cancel: true }),
            this.removeFromQueue(userId)
        ])

    }

    private async removeFromQueue(userId: number){

        await Promise.all([
            this.cache.del('mmseeker:'+userId),
            this.cache.lrem('mmqueue', [userId])
        ])

    }

    private dispatchAwardProgress(userId: number) {

        this.awards.dispatchProgress({
            userId, handler: 'online_wins', progress: 1, type: 'add'
        })

    }

    private registerGameFlowHandlers(){

        ChessGameFlow.clearHandlers('online')

        ChessGameFlow.registerInitialBoardHandler('online', async() => {

            return { board: StartPositionFEN, history: [] }

        })

        ChessGameFlow.registerGameJoinHandler('online', async (game, player) => {

            const players = await this.games.getAllPlayers(game.id)
            if(players.length != 2) return;
            // after both players joined a game, start timers countdown
            const clock = await this.clocks.updateClock(game.id, 'w')
            await this.clocks.deliverClockUpdates(game.id, clock, players.map(p => p.userId))

        })

        ChessGameFlow.registerMoveHandler('online', async(move, history, status, player) => {

            const game = await this.games.getGame(move.gameId)
            if(!game) throw new Error('Game #'+move.gameId+' does not exist')

            const players = await this.games.getAllPlayers(game.id)

            const lastMove = history.length
                ? history.sort((prev, next) => prev.orderNum < next.orderNum ? -1 : 1).slice(-1)[0]
                : undefined

            const lastBoardState = lastMove ? lastMove.result : StartPositionFEN

            if(FENtoTurnSide(lastBoardState) != player.position)
                throw new WrongMoveError('It is not player\'s turn to make a move at '+lastBoardState+': User is playing '+player.position)

            validator.load(StartPositionFEN)
            for(let move of history) {
                validator.move(UCItoSANmove(validator.fen(), move.move))
            }

            let moveResult: Move

            try {

                moveResult = validator.move(UCItoSANmove(lastBoardState, move.move))
                if(moveResult.after == lastBoardState) throw new Error('Board state not modified')

            } catch(ex) {

                throw new WrongMoveError('Invalid move '+move.move+' at '+lastBoardState+': '+(ex as Error).message)

            }

            move.result = moveResult.after

            const next = FENtoTurnSide(moveResult.after),
                finished = validator.isGameOver(),
                isDraw = validator.isDraw()

            //TODO: check repetition draw rule outside chessjs

            const opponent = players
                .find(p => p.position != player.position)
            if(!opponent)
                throw new Error('Game #'+move.gameId+' has no assigned player eligible for scoring a win')

            if(finished) {

                status.finished = true

                if(isDraw) {
                    status.drawn = true
                    for(let userId of [player.userId, opponent.userId])
                        this.mmfinish_msg.send({ gameId: game.id, userId, result: 'draw' })
                } else {
                    status.winnerId = player.userId
                    this.mmfinish_msg.send({ gameId: game.id, userId: player.userId, result: 'win' })
                    this.mmfinish_msg.send({ gameId: game.id, userId: opponent.userId, result: 'loss' })
                }

                if(status.winnerId) this.dispatchAwardProgress(status.winnerId)
            
            }

            // update clocks
            if(finished) await this.clocks.removeClockData(game.id)
            else if(move.by != next) {
                const clock = await this.clocks.updateClock(game.id, next, { same: false, add: getAfterMoveClockIncrease() })
                await this.clocks.deliverClockUpdates(game.id, clock, players.map(p => p.userId))
            }

            return move as IChessGameMove

        })

        ChessGameFlow.registerClockDataHandler('online', async (game) => {
            const clock = await this.clocks.getClock(game.id)
            if(!clock) return undefined
            const { w, b, next } = clock
            return { w, b, next }
        })

        ChessGameFlow.registerGameResignHandler('online', async (game, players, resignedUserId, history) => {
            const winner = players.find(p => p.userId != resignedUserId),
                result : ChessGameFinishResult =
                    history.length < getMinMovesForNonInterruptedGame()
                    ? 'interrupt' : 'loss'

            this.mmfinish_msg.send({ gameId: game.id, userId: resignedUserId, result: result != 'interrupt' ? 'loss' : 'interrupt' })
            if(winner) {
                this.mmfinish_msg.send({ gameId: game.id, userId: winner.userId, result: result != 'interrupt' ? 'win' : 'interrupt' })
                if(result != 'interrupt') this.dispatchAwardProgress(winner.userId)
            }
            if(result == 'interrupt')
                await this.onMatchmakingGameInterrupt(resignedUserId)

            return result
        })

        ChessGameFlow.registerGameFinishHandler('online', async (game, status, history, players) => {

            await this.clocks.removeClockData(game.id);
            
            if (players.some(p => p.resigned)) {
                return 'resigned';
            }

            validator.load(StartPositionFEN);
            for (let move of history) {
                validator.move(UCItoSANmove(validator.fen(), move.move));
            }

            if (status.drawn || validator.isDraw()) {
                if (validator.isStalemate()) {
                    return 'stalemate';
                }

                if (validator.isInsufficientMaterial()) {
                    return 'auto_draw_insufficient_material';
                }

                if (validator.isThreefoldRepetition()) {
                    return 'auto_draw_repetition';
                }

                if (validator.isDrawByFiftyMoves()) {


                    return 'auto_draw_50moves';
                }

                return 'approved_draw';
            }


            const movesAvailable = validator.moves();

            if (movesAvailable.length === 0) {
                if (validator.inCheck()) {
                    return 'checkmate';
                } else {
                    return 'stalemate';
                }
            }

            return 'clock_expiry';   

        })

        ChessGameFlow.registerDrawCheckHandler('online', (game, players, history) => {

            if (!history.length) return -1;

            const historyFens = history.map(h => h.result);
            const [movesUntilDraw, reason] = validator.countMovesUntilDraw(historyFens);

            return movesUntilDraw;
        });



        ChessGameFlow.registerHistoryExportHandler('online', async (game, history) => {

            const moves = history.map(h => h.move);

            return validator.getFullPGN(StartPositionFEN, moves);

        });

    }

}

@Injectable()
export class MatchmakingQueueCoordinator implements OnApplicationBootstrap, OnApplicationShutdown {

    private cache: CacheClient
    private mq: ServiceMessaging

    constructor(){
        this.cache = new CacheClient()
        this.mq = new ServiceMessaging()
    }

    private resolveQueue = true

    async onApplicationBootstrap() {
        this.resolveQueue = true
        this.queueResolutionLoop()
    }

    async onApplicationShutdown(signal?: string) {
        this.resolveQueue = false
    }
    
    private async queueResolutionLoop(){

        if(!this.resolveQueue) return;

        let nextStepDelay = 1_000

        try {

            let queue = await this.cache.lpop<number>('mmqueue', DEFAULT_QUEUE_PROCESSING_ENTRIES_PER_STEP)
            if(queue.length) nextStepDelay = 1
            const remaining = await this.performQueueResolutionStep(queue)

            await this.cache.rpush('mmqueue', remaining)
            
        } finally {
            setTimeout(() => this.queueResolutionLoop(), nextStepDelay)
        }

    }

    private async performQueueResolutionStep(userIds: number[]){

        if(!userIds.length) return [];

        const queue = await this.cache.mget<MatchSeekEntry & { f?: boolean }>(userIds.map(u => 'mmseeker:'+u))

        return queue
        .sort((e1, e2) => {
            // sort by added time, from oldest to newest
            return e1.iat < e2.iat ? -1 : 1
        }).map((entry, idx) => {

            // if entry is marked as paired with previous entries, skip it
            if(entry.f) return undefined;
            
            const dev = this.getSeekMaxDeviation(entry)
            
            let offset = idx

            while(offset < queue.length) {

                const next = queue[++offset]

                if(next && !next.f && next.uid != entry.uid) {
                    const nextdev = this.getSeekMaxDeviation(next)

                    if(nextdev[0] <= dev[1] || dev[0] <= nextdev[1]) {
                        // mark entries in queue to skip next searches for them
                        entry.f = true
                        next.f = true
                        this.resolveMatchSeekEntriesPair(entry, next)
                        return undefined
                    }
                }

            }
            //TODO: implement auto assignment strategy (with predefined user profiles)
            return entry

        }).filter(entry => !!entry)
        .map(e => e.uid)

    }

    private getSeekMaxDeviation(entry: MatchSeekEntry){
        let { iat, r } = entry,
            period = Math.floor((Date.now() - iat) / getRatingDiffStepIncrPeriod()),
            dev = period * RATING_DIFF_DEVIATION_PER_STEP,
            wr = entry.wr || 0.5

        // reduce min deviation by 1% per each 1% of winrate lower than 50%
        if(wr < 0.5) dev -= Math.floor(dev * (0.5 - wr))
        // increase max deviation by 1% per each 1% of winrate higher than 50%
        else if(wr > 0.5) dev += Math.floor(dev * (wr - 0.5))

        let min = r - dev, max = r + dev

        return [
            min > 0 ? min : 0,
            max
        ] as [min: number, max: number]
    }

    private async resolveMatchSeekEntriesPair(e1: MatchSeekEntry, e2: MatchSeekEntry) {
        await this.mq.sendMessage('mm_gamefound', { users: [e1.uid, e2.uid], ratings: [e1.r, e2.r] }, { default_dlq: 'mm_gamefound_dlq' })
    }

}