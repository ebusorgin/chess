import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ScheduledTasksManager } from "./misc/ScheduledTasks.provider";
import { GameFinishMessaging } from "./events/GameFinish.events";
import { GameFlowHandlersProvider } from "./GameFlowHandlers.provider";
import { DLM } from "../modules/DistributedLock.module";
import { CacheClient } from "../modules/CacheClient.module";
import { IGameClockControlData, IGameClockData } from "../types/model/GameClock.model";
import { ChessGameMode, ChessGamePosition } from "../types/model/ChessGame.model";
import { ChessClockUpdateEventType } from "../types/events/event_types/GameClockUpdate.event";
import { randomUUID } from "crypto";
import { EventQueueDispatcher } from "../modules/events/EventQueueDispatcher.module";
import { CacheQueueStorageAdapter } from "../modules/events/adapters/Cache.QueueStorageAdapter";
import { ClockFreezeGamemodes, ClockInitialTimePerGamemode } from "../constants/ClocksControl.constants";
import { ServiceMessaging } from "../modules/events/mq/ServiceMessaging.module";
import { GameClockFrozenError } from "../types/errors/GameClock.errors";
import { PlayerConnectedEventType, PlayerDisconnectedEventType } from "../types/events/event_types/PlayerConnection.event";

const getGameClockFreezeTimeout = () => 
    !process.env.DEBUG_DELAYED_ACTIONS
    ? 30_000 // 30 sec
    : 1_000 // 1 sec for testing/debugging

const DEFAULT_CLOCK_DATA_TTL = 
    !process.env.DEBUG_DELAYED_ACTIONS
    // 2x default clock time in seconds
    ? 600 // 10 min
    : 30 // 30 sec for testing/debugging

type ClockExpiryGamemodeHandler = (gameId: number, winnerId: number, loserId: number) => void

@Injectable()
export class GameClockHandlersProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private gamefinish_msg: GameFinishMessaging
    private cache: CacheClient
    private event_dispatcher: EventQueueDispatcher
    private mq: ServiceMessaging

    constructor(
        private readonly games: GameFlowHandlersProvider,
        private readonly stm: ScheduledTasksManager,
    ){

        this.gamefinish_msg = new GameFinishMessaging()
        this.cache = new CacheClient()
        this.event_dispatcher = new EventQueueDispatcher(
            new CacheQueueStorageAdapter(false)
        )
        this.mq = new ServiceMessaging()

    }

    async onApplicationBootstrap() {
        await this.games.startupLock.acquire()
        try {
            this.initClockTimeoutHandlers()
            this.initClockFreezeTimeoutHandlers()
            await Promise.all([
                this.mq.subscribeToQueue<{ userId: string }>('player_dc', this.onDisconnectMessage.bind(this), 'player_dc_dlq'),
                this.mq.subscribeToQueue<{ userId: string }>('player_connect', this.onReconnectMessage.bind(this), 'player_connect_dlq')
            ])
        } finally {
            this.games.startupLock.release()
        }
    }

    async onApplicationShutdown(signal?: string) {
        await this.games.shutdownLock.acquire()
        try {
            await this.clearClockTimeoutHandlers()
            await this.mq.dispose()
        } finally {
            this.games.shutdownLock.release()
        }
    }

    public get clockFreezeTimeout() { return getGameClockFreezeTimeout() }

    private getDefaultClockTime(mode: ChessGameMode) {
        return !process.env.DEBUG_DELAYED_ACTIONS ? ClockInitialTimePerGamemode[mode] : 2_000
    }

    private clockExpiryGamemodeHandlers: {[key in ChessGameMode]?: ClockExpiryGamemodeHandler[] } = {}

    public registerClockTimeoutHandler(mode: ChessGameMode, callback: ClockExpiryGamemodeHandler) {
        if(!this.clockExpiryGamemodeHandlers[mode])
            this.clockExpiryGamemodeHandlers[mode] = [callback]
        else this.clockExpiryGamemodeHandlers[mode].push(callback)
    }

    private async onDisconnectMessage({ userId } : { userId: string }) {

        await this.freezeAllClocks(+userId)

    }

    private async onReconnectMessage({ userId } : { userId: string }) {

        await this.unfreezeAllClocks(+userId)

    }

    private async freezeAllClocks(userId: number) {

        const gamesCount = await this.games.countActiveGames(userId, ClockFreezeGamemodes)
        if(!gamesCount) return;

        const games = await this.games.listActiveGames(userId, ClockFreezeGamemodes)
        await Promise.all(
            games.map(async game => {
                const players = await this.games.getAllPlayers(game.gameId)
                await this.freezeClock(game.gameId, userId)
                await this.deliverClockFreezeEvents(
                    game.gameId, userId, players.filter(p => p.userId != userId).map(p => p.userId)
                )
            })
        )

    }

    private async deliverClockFreezeEvents(gameId: number, userId: number, toUsers: number[]){

        await Promise.all(toUsers.map(async toUserId => {
            const evt : PlayerDisconnectedEventType = {
                type: 'player_disconnected',
                id: randomUUID(),
                data: {
                    gameId, userId, exp: getGameClockFreezeTimeout()
                }
            }
            await this.event_dispatcher.dispatch(toUserId.toString(), [evt])
        }))
    }

    private async unfreezeAllClocks(userId: number){

        const gamesCount = await this.games.countActiveGames(userId, ClockFreezeGamemodes)
        if(!gamesCount) return;

        const games = await this.games.listActiveGames(userId, ClockFreezeGamemodes)
        await Promise.all(
            games.map(async game => {
                const players = await this.games.getAllPlayers(game.gameId),
                    reconnectedPlayer = players.find(p => p.userId == userId)

                if(!reconnectedPlayer) return;

                await this.unfreezeClock(game.gameId, [reconnectedPlayer.position])
                await this.deliverClockUnfreezeEvents(
                    game.gameId, userId, players.filter(p => p.userId != userId).map(p => p.userId)
                )
            })
        )

    }

    private async deliverClockUnfreezeEvents(gameId: number, userId: number, toUsers: number[]) {

        await Promise.all(toUsers.map(async toUserId => {
            const evt : PlayerConnectedEventType = {
                type: 'player_connected',
                id: randomUUID(),
                data: {
                    gameId, userId
                }
            }
            await this.event_dispatcher.dispatch(toUserId.toString(), [evt])
        }))

    }

    private async handleGameFinishOnClockExpiry(
        gameId: number,
        next: ChessGamePosition,
        overrideLoser: number = 0
    ) {

        const [game, players] = await Promise.all([
            this.games.getGame(gameId),
            this.games.getAllPlayers(gameId)
        ]),
            loser = players.find(p => overrideLoser ? p.userId == overrideLoser : p.position == next)

        if(!loser) {
            // for AI games, continue gamefinish flow assigning the only player as a winner
            if(game.mode != 'ai')
                throw new Error(
                    'Clock expiry triggered in game #'+gameId+' but no player assigned to become a loser'
                )
        }

        const winner = players.find(p => p.userId != (loser ? loser.userId : 0))

        this.gamefinish_msg.send({
            gameId, reason: 'clock_expiry', status: {
                finished: true, drawn: false, winnerId: winner ? winner.userId : -1
            }
        })

        if(this.clockExpiryGamemodeHandlers[game.mode]) {
            this.clockExpiryGamemodeHandlers[game.mode]!.map(handler => handler(
                gameId, winner ? winner.userId : 0, loser ? loser.userId : 0
            ))
        }

    }

    private clockTimeoutUnsub: { unsubscribe: () => Promise<void> } | null = null 

    private initClockTimeoutHandlers(){

        this.clockTimeoutUnsub = this.stm.subscribe<{ gameId: number }>('gameclock', async ({ gameId }) => {

            if(!gameId) return;

            const status = await this.games.getGameStatus(gameId)

            if(status && status.finished) return;

            let clock = await this.getClock(gameId, true) //TODO: proper fix instead of resetting a clock

            if(!clock) throw new Error(
                'Clock expiry triggered in game #'+gameId+' but no actual clock data found in store'
            )

            await this.handleGameFinishOnClockExpiry(gameId, clock.next)

            const lock = await DLM.acquire(['clock:'+gameId])

            try {

                await this.cache.del('clock:'+gameId)

            } finally { await DLM.release(lock) }

        })

    }

    private clockFreezeTimeoutUnsub: { unsubscribe: () => Promise<void> } | null = null 

    private initClockFreezeTimeoutHandlers() {

        this.clockFreezeTimeoutUnsub = this.stm.subscribe<{ initiator: number, gameId: number }>(
            'gameclock_freeze_timeout',
            async ({ initiator, gameId }) => {

                if(!initiator || !gameId) return;

                const status = await this.games.getGameStatus(gameId)

                if(status && status.finished) return;

                await this.games.resign(gameId, initiator, 'disconnect_timeout')

                const lock = await DLM.acquire(['clock:'+gameId])

                try {

                    await this.cache.del('clock:'+gameId)

                } finally { DLM.release(lock) }

            }
        )

    }

    private async clearClockTimeoutHandlers() {

        if(this.clockFreezeTimeoutUnsub) {
            await this.clockFreezeTimeoutUnsub.unsubscribe()
            this.clockFreezeTimeoutUnsub = null
        }
        if(this.clockTimeoutUnsub) {
            await this.clockTimeoutUnsub.unsubscribe()
            this.clockTimeoutUnsub = null
        }

    }

    async updateClock(
        gameId: number,
        next: ChessGamePosition,
        options: { same: boolean, add: number, forceUnfreeze?: ChessGamePosition[] } = { same: false, add: 0 }
    ): Promise<IGameClockControlData<ChessGamePosition>> {

        const clock = (await this.getClock(gameId, true))!

        if(clock.b == -1 && clock.b == -1)
            // force remove time controls for games with default time control = -1
            return { w: clock.w, b: clock.b, next: clock.next, frozenAt: { w: 0, b: 0 }, upd: 0 }

        if((clock.frozenAt.w || clock.frozenAt.b) && !options.forceUnfreeze) {
            throw new GameClockFrozenError(
                'Cannot update game clock in game #'+gameId+' as it is currently frozen'
            )
        } else if(options.forceUnfreeze) {
            for(let position of options.forceUnfreeze) {
                switch(position) {
                    case 'w':
                        clock.frozenAt.w = 0
                        break
                    case 'b':
                        clock.frozenAt.b = 0
                        break
                    default:
                        throw new Error('Invalid position provided to unfreeze a clock: '+position)
                }
            }
        }

        const upd = Date.now()

        const lock = await DLM.acquire(['clock:'+gameId])

        try {

            const prev = options.same ? next : next == 'w' ? 'b' : 'w'

            clock[prev] += options.add + (Date.now() - upd) // compensate distributed lock wait time
            clock.next = next
            clock.upd = upd

            await this.stm.setTimeout('gameclock', gameId.toString(), clock[clock.next], { gameId })

            await Promise.all([
                this.cache.set('clock:'+gameId, clock, DEFAULT_CLOCK_DATA_TTL)
            ])

            return { w: clock.w, b: clock.b, next: clock.next, frozenAt: clock.frozenAt } as IGameClockControlData<ChessGamePosition>

        } finally { await DLM.release(lock) }

    }

    async freezeClock(gameId: number, disconnectedUserId: number) {

        const lock = await DLM.acquire(['clock:'+gameId])

        try {

            const clock = (await this.getClock(gameId, true))!
            if(!clock) return;

            const currentPlayer = (await this.games.getAllPlayers(gameId))
                .find(p => p.userId == disconnectedUserId)

            if(!currentPlayer) return;

            clock.frozenAt = {
                w: currentPlayer.position == 'w' ? Date.now() : clock.frozenAt.w,
                b: currentPlayer.position == 'b' ? Date.now() : clock.frozenAt.b
            }

            await Promise.all([
                this.cache.set('clock:'+gameId, clock, DEFAULT_CLOCK_DATA_TTL)
            ])

            await this.stm.setTimeout(
                'gameclock_freeze_timeout',
                gameId.toString()+'_'+disconnectedUserId,
                getGameClockFreezeTimeout(),
                { gameId, initiator: currentPlayer.userId }
            )


        } finally { await DLM.release(lock) }

    }

    async unfreezeClock(gameId: number, positions?: ChessGamePosition[]) {

        let clock : IGameClockControlData<ChessGamePosition> = (await this.getClock(gameId, true))!
        if(!clock) return;

        const add = 0 //Date.now() - (clock.frozenAt || Date.now())

        clock = await this.updateClock(gameId, clock.next, { same: true, add, forceUnfreeze: positions })

        const players = await this.games.getAllPlayers(gameId),
            unfreezePlayers = players.filter(p => positions ? positions.includes(p.position) : true),
            playerIds = players.map(p => p.userId)

        await Promise.all(
            unfreezePlayers.map(async player => {
                await this.stm.clearTimeout('gameclock_freeze_timeout', gameId.toString()+'_'+player.userId)
            })
        )

        this.deliverClockUpdates(gameId, clock, playerIds)

    }

    async removeClockData(gameId: number){

        await this.cache.del('clock:'+gameId)
        await this.stm.clearTimeout('gameclock', gameId.toString())

    }

    async deliverClockUpdates(gameId: number, clock: IGameClockData<ChessGamePosition>, playerIds: number[]) {

        const { w, b, next } =  clock

        await Promise.all(playerIds.map(async pid => {
            const evt : ChessClockUpdateEventType = {
                type: 'clock',
                id: randomUUID(),
                data: { w, b, next, gameId }
            }
            await this.event_dispatcher.dispatch(pid.toString(), [evt])
        }))

    }

    async getClock(gameId: number, upsert: boolean = false)
    : Promise<IGameClockControlData<ChessGamePosition> | null | undefined> {

        const lock = upsert == false ? await DLM.acquire(['clock:'+gameId]) : undefined

        try {

            let clock = await this.cache.get<IGameClockControlData<ChessGamePosition>>('clock:'+gameId)

            if(!clock && upsert) {
                const { mode } = await this.games.getGame(gameId)
                clock = {
                    w: this.getDefaultClockTime(mode),
                    b: this.getDefaultClockTime(mode),
                    frozenAt: { w: 0, b: 0 }, upd: 0,
                    next: 'w'//, upd: Date.now()
                } as IGameClockControlData<ChessGamePosition>
                await this.cache.set('clock:'+gameId, clock, DEFAULT_CLOCK_DATA_TTL)
            } else if(clock && !clock.frozenAt.b && !clock.frozenAt.w) {
                clock[clock.next] -= Date.now() - clock.upd
            }

            return clock

        } finally {

            if(lock) await DLM.release(lock)
        
        }

    }

}