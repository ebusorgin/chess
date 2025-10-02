process.argv.push('name=test')

import 'mocha'
import { expect } from 'chai'
import { MatchmakingProvider, MatchmakingQueueCoordinator } from '../../../src/providers/Matchmaking.provider'
import { ScheduledTasksManager } from '../../../src/providers/misc/ScheduledTasks.provider'
import { GameFlowHandlersProvider } from '../../../src/providers/GameFlowHandlers.provider'
import { CacheQueueStorageAdapter } from '../../../src/modules/events/adapters/Cache.QueueStorageAdapter'
import { GameEvent } from '../../../src/types/events/GameEvent.types'
import { ChessGameCreatedEvent } from '../../../src/types/events/event_types/GameCreated.event'
import { PlayerJoinedEvent } from '../../../src/types/events/event_types/PlayerJoined.event'
import { GameClockUpdateEvent } from '../../../src/types/events/event_types/GameClockUpdate.event'
import { GameFinishedEventType } from '../../../src/types/events/event_types/GameFinished.event'
import { PaywallProvider } from '../../../src/providers/Paywall.provider'
import { LeaderboardsProvider } from '../../../src/providers/Leaderboards.provider'
import { GameClockHandlersProvider } from '../../../src/providers/GameClockHandlers.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { consumeEventQueue } from '../helpers/EventConsumers'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'
import { FENtoTurnSide } from '../../../src/modules/helpers/chess/FENToBoard.helpers'
import { GameFinishedError } from '../../../src/types/errors/GameAccessibility.errors'

describe('MatchmakingProvider integration testing', () => {

    const stm = new ScheduledTasksManager(),
        gameflow = new GameFlowHandlersProvider(),
        profiles = new ProfileDataProvider(),
        pw = new PaywallProvider(),
        clocks = new GameClockHandlersProvider(gameflow, stm),
        mmqueue = new MatchmakingQueueCoordinator(),
        lb = new LeaderboardsProvider(profiles)

    const mm = new MatchmakingProvider(gameflow, clocks, pw)

    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        await gameflow.onApplicationBootstrap()
        await pw.onApplicationBootstrap()
        await profiles.onApplicationBootstrap()
        await clocks.onApplicationBootstrap()
        await mm.onApplicationBootstrap()
        await mmqueue.onApplicationBootstrap()
        await lb.onApplicationBootstrap()
        process.env.DEBUG_DELAYED_ACTIONS = '1'
        process.env.DISABLE_MATCHMAKING_PAYWALL = '1'

    })

    after(async function(){

        await mm.stopGameSeek(u1)
        await mm.stopGameSeek(u2)

        await gameflow.onApplicationShutdown()
        await mm.onApplicationShutdown()
        await clocks.onApplicationShutdown()
        await mmqueue.onApplicationShutdown()
        await pw.onApplicationShutdown()
        await lb.onApplicationShutdown()
        await profiles.onApplicationShutdown()
        await users.destroy()
        delete process.env.DEBUG_DELAYED_ACTIONS
        delete process.env.DISABLE_MATCHMAKING_PAYWALL

    })

    const queueAdapter = new CacheQueueStorageAdapter<GameEvent<string, any>>(true)

    describe('Match seek & resign', () => {

        after(async function(){

            const games = await Promise.all([u1, u2].map(async userId => await gameflow.listActiveGames(userId, ['online'])))
            await Promise.all(games.flat().map(
                async game => await gameflow.finishGame(game.gameId, { finished: true, drawn: true, winnerId: 0 }, 'approved_draw')
            ))
            await queueAdapter.flush(u1.toString())
            await queueAdapter.flush(u2.toString())

        })

        let gameId!: number

        it('Find online game by two players of close ratings: should find at first step proc', async function(){

            this.timeout(10_000)

            const [m1, m2] = await Promise.all([
                    mm.findGame(u1),
                    mm.findGame(u2)
                ])

            const [res1, res2] = await Promise.all<{ gameId: number }>([
                    new Promise(r => m1.subscribe(r)),
                    new Promise(r => m2.subscribe(r))
                ])

            expect(res1.gameId).not.undefined
            expect(res2.gameId).not.undefined
            expect(res1.gameId).eq(res2.gameId)

            gameId = res1.gameId

        })

        it('Get actual game: should exist and have both players participating', async function(){

            if(!gameId) return this.skip()

            const game = await gameflow.getGame(gameId),
                player1 = await gameflow.getPlayerOfGame(gameId, u1),
                player2 = await gameflow.getPlayerOfGame(gameId, u2)

            expect(game).not.undefined
            expect(player1).not.undefined
            expect(player2).not.undefined

        })

        it('Consume events by both players: should contain "game_created", "player_joined" and "clock" event types', async function(){

            for(let userId of [u1, u2]) {

                const events = await consumeEventQueue(userId)

                expect(events.length).gte(3)
                expect(events.find(
                    e => e.type == 'game_created' &&
                    (e.data as ChessGameCreatedEvent).gameId == gameId
                )).not.undefined
                expect(events.find(
                    e => e.type == 'player_joined' &&
                    (e.data as PlayerJoinedEvent).gameId == gameId &&
                    (e.data as PlayerJoinedEvent).userId != userId
                )).not.undefined
                const clock = events.find(
                    e => e.type == 'clock' &&
                    (e.data as GameClockUpdateEvent).gameId == gameId
                )! as { data: GameClockUpdateEvent }
                expect(clock).not.undefined
                expect(clock.data.next).eq('w')
                expect(clock.data.gameId).eq(gameId)
                expect(clock.data.w).above(0)
                expect(clock.data.b).above(0)
                expect(clock.data.b).gte(clock.data.w)

            }

        })

        it('Check clock data: should decrement for first moving playside', async function(){

            if(!gameId) return this.skip()

            const clock = (await gameflow.getClock(gameId))!

            expect(clock).not.undefined

            expect(clock.next).eq('w')
            expect(clock.w).lt(clock.b)

        })

        it('Resign from matchmaking game by one of players: should update gme status & deliver game_finished updates', async function(){

            if(!gameId) return this.skip()

            await gameflow.resign(gameId, u1)

            const clock = (await gameflow.getClock(gameId))!

            expect(clock).undefined

            const status = await gameflow.getGameStatus(gameId)
            expect(status.finished).eq(true)
            expect(status.winnerId).eq(0) // interrupt

            const players = await gameflow.getAllPlayers(gameId)
            expect(players.find(p => p.userId == u1)!.resigned).eq(true)

        })

        it('Consume events of both players: should contain game_finished event', async function(){

            for(let userId of [u1, u2]) {

                const events = await consumeEventQueue(userId)

                expect(events.length).gte(1)
                const finishEvent = events.find(e => e.type == 'game_finished')! as GameFinishedEventType
                expect(finishEvent).not.undefined
                expect(finishEvent.data.gameId).eq(gameId)
                expect(finishEvent.data.result).eq('interrupt')
                expect(finishEvent.data.reason).eq('resigned')

            }

        })

        describe('Concurrent match seek', () => {

            const CONCURRENCY_USERS_COUNT = 200

            let userIds: number[] = []

            before(async function(){

                this.timeout(30_000)

                userIds = await Promise.all(
                    new Array(CONCURRENCY_USERS_COUNT).fill(0)
                    .map(async () => (await users.createUser()).id)
                )

            })

            it('Concurrently find games by multiple users: should find non-repeated games for all users', async function(){

                this.timeout(30_000)

                const games = await Promise.all(userIds.map(async userId => {

                    const m = await mm.findGame(userId)
                    return new Promise<number>(r => m.subscribe(({ gameId }) => r(gameId)))

                }))

                expect(games.length).eq(CONCURRENCY_USERS_COUNT)

                const unique = new Set(games.filter(g => !!g))
                expect(unique.size).eq(CONCURRENCY_USERS_COUNT / 2)

            })

        })

    })

    describe('Mathmaking playthrough: full game', () => {

        after(async function(){

            const games = await Promise.all([u1, u2].map(async userId => await gameflow.listActiveGames(userId, ['online'])))
            await Promise.all(games.flat().map(
                async game => await gameflow.finishGame(game.gameId, { finished: true, drawn: true, winnerId: 0 }, 'approved_draw')
            ))
            await queueAdapter.flush(u1.toString())
            await queueAdapter.flush(u2.toString())

        })

        let gameId!: number

        it('Find online game by two players of close ratings: should find at first step proc', async function(){

            this.timeout(10_000)

            const [m1, m2] = await Promise.all([
                    mm.findGame(u1),
                    mm.findGame(u2)
                ])

            const [res1, res2] = await Promise.all<{ gameId: number }>([
                    new Promise(r => m1.subscribe(r)),
                    new Promise(r => m2.subscribe(r))
                ])

            expect(res1.gameId).not.undefined
            expect(res2.gameId).not.undefined
            expect(res1.gameId).eq(res2.gameId)

            gameId = res1.gameId

        })

        it('Consume events by both players: should contain "game_created", "player_joined" and "clock" event types', async function(){

            for(let userId of [u1, u2]) {

                const events = await consumeEventQueue(userId)

                expect(events.length).gte(3)
                expect(events.find(
                    e => e.type == 'game_created' &&
                    (e.data as ChessGameCreatedEvent).gameId == gameId
                )).not.undefined
                expect(events.find(
                    e => e.type == 'player_joined' &&
                    (e.data as PlayerJoinedEvent).gameId == gameId &&
                    (e.data as PlayerJoinedEvent).userId != userId
                )).not.undefined
                const clock = events.find(
                    e => e.type == 'clock' &&
                    (e.data as GameClockUpdateEvent).gameId == gameId
                )! as { data: GameClockUpdateEvent }
                expect(clock).not.undefined
                expect(clock.data.next).eq('w')
                expect(clock.data.gameId).eq(gameId)
                expect(clock.data.w).above(0)
                expect(clock.data.b).above(0)
                expect(clock.data.b).gte(clock.data.w)

            }

        })

        it('Finish a game by moving until someone wins: should succeed', async function(){

            this.timeout(30_000)

            if(!gameId) return this.skip()

            const players = await gameflow.getAllPlayers(gameId)

            let status = await gameflow.getGameStatus(gameId)

            while(!status.finished) {

                const board = await gameflow.getBoard(gameId),
                    history = await gameflow.getHistory(gameId),
                    playside = FENtoTurnSide(board),
                    valid = gameflow.getValidMoves(board, history, playside),
                    nextmove = valid[Math.floor(Math.random() * valid.length)],
                    player = players.find(p => p.position == playside)!

                try {

                    const result = await gameflow.makeMove(player.userId, gameId, nextmove)

                    console.log('\t', player.position, ' -> ', nextmove, ' -> ', result)

                } catch(e) {

                    if(!(e instanceof GameFinishedError)) throw e

                }

                status = await gameflow.getGameStatus(gameId)

            }

        })

        it('Consume events of both players: should contain game_finished events', async function(){

            for(let userId of [u1, u2]) {

                const events = await consumeEventQueue(userId)

                expect(events.length).gte(2)
                const finishEvent = events.find(e => e.type == 'game_finished')! as GameFinishedEventType
                expect(finishEvent).not.undefined
                expect(finishEvent.data.gameId).eq(gameId)
                expect(['win', 'loss', 'draw']).includes(finishEvent.data.result)
                expect(finishEvent.data.reason).to.be.a('string')

            }

        })

    })

    describe('Matchmaking playthrough: move timeout', () => {

        after(async function(){

            const games = await Promise.all([u1, u2].map(async userId => await gameflow.listActiveGames(userId, ['online'])))
            await Promise.all(games.flat().map(
                async game => await gameflow.finishGame(game.gameId, { finished: true, drawn: true, winnerId: 0 }, 'approved_draw')
            ))
            await queueAdapter.flush(u1.toString())
            await queueAdapter.flush(u2.toString())

        })

        let gameId!: number

        it('Find online game by two players of close ratings: should find at first step proc', async function(){

            this.timeout(10_000)

            const [m1, m2] = await Promise.all([
                    mm.findGame(u1),
                    mm.findGame(u2)
                ])

            const [res1, res2] = await Promise.all<{ gameId: number }>([
                    new Promise(r => m1.subscribe(r)),
                    new Promise(r => m2.subscribe(r))
                ])

            expect(res1.gameId).not.undefined
            expect(res2.gameId).not.undefined
            expect(res1.gameId).eq(res2.gameId)

            gameId = res1.gameId

        })

        it('Consume events by both players: should contain "game_created", "player_joined" and "clock" event types', async function(){

            for(let userId of [u1, u2]) {

                const events = await consumeEventQueue(userId)

                expect(events.length).gte(3)
                expect(events.find(
                    e => e.type == 'game_created' &&
                    (e.data as ChessGameCreatedEvent).gameId == gameId
                )).not.undefined
                expect(events.find(
                    e => e.type == 'player_joined' &&
                    (e.data as PlayerJoinedEvent).gameId == gameId &&
                    (e.data as PlayerJoinedEvent).userId != userId
                )).not.undefined
                const clock = events.find(
                    e => e.type == 'clock' &&
                    (e.data as GameClockUpdateEvent).gameId == gameId
                )! as { data: GameClockUpdateEvent }
                expect(clock).not.undefined
                expect(clock.data.next).eq('w')
                expect(clock.data.gameId).eq(gameId)
                expect(clock.data.w).above(0)
                expect(clock.data.b).above(0)
                expect(clock.data.b).gte(clock.data.w)

            }

        })

        it('Wait for next player\'s move timeout: should finish a game with resigned result', async function(){

            this.timeout(5_000)

            if(!gameId) return this.skip()

            await Promise.all([u1, u2].map(async userId => {

                const events = await consumeEventQueue(userId, 3_000)

                const evt = events.find(e => e.type == 'game_finished') as GameFinishedEventType

                expect(evt.data.gameId).eq(gameId)
                const player = (await gameflow.getPlayerOfGame(gameId, userId))!
                expect(player).not.undefined
                // white should lose here
                expect(evt.data.result).eq(player.position == 'w' ? 'loss' : 'win')
                expect(evt.data.reason).eq('clock_expiry')

            }))

        })

    })

})