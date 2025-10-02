process.argv.push('name=test')

import 'mocha'
import { expect } from 'chai'
import { GameDrawHandlersProvider } from '../../../src/providers/GameDrawHandlers.provider'
import { GameFinishedError, GameModeConditionError, GameNotFoundError, NotGameParticipantError } from '../../../src/types/errors/GameAccessibility.errors'
import { EventQueueConsumer } from '../../../src/modules/events/EventQueueConsumer.module'
import { CacheQueueStorageAdapter } from '../../../src/modules/events/adapters/Cache.QueueStorageAdapter'
import { DefaultEventItemType } from '../../../src/modules/events/adapters/QueueStorageAdatper.interface'
import { ChessDrawDeclinedEventType, ChessDrawRequestEventType } from '../../../src/types/events/event_types/GameDrawRequest.event'
import { GameFlowHandlersProvider } from '../../../src/providers/GameFlowHandlers.provider'
import { DrawRequestAlreadySentError, DrawRequestInvalidatedError, DrawRequestNotFoundError } from '../../../src/types/errors/Draws.errors'
import { PrivateGameHandlersProvider } from '../../../src/providers/PrivateGames.provider'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'
import { MatchmakingProvider } from '../../../src/providers/Matchmaking.provider'
import { GameClockHandlersProvider } from '../../../src/providers/GameClockHandlers.provider'
import { ScheduledTasksManager } from '../../../src/providers/misc/ScheduledTasks.provider'
import { PaywallProvider } from '../../../src/providers/Paywall.provider'
import { consumeEventQueue } from '../helpers/EventConsumers'
import { GameFinishedEventType } from '../../../src/types/events/event_types/GameFinished.event'
import { RatingShiftEventType } from '../../../src/types/events/event_types/Rating.event'
import { LeaderboardsProvider } from '../../../src/providers/Leaderboards.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { GameEvent } from '../../../src/types/events/GameEvent.types'

describe('GameDrawHandlersProvider integration tests', () => {

    const draws = new GameDrawHandlersProvider()

    const games = new GameFlowHandlersProvider()
    const profiles = new ProfileDataProvider()
    const stm = new ScheduledTasksManager()
    const clocks = new GameClockHandlersProvider(games, stm)
    const pg = new PrivateGameHandlersProvider(games, clocks, profiles)
    const queueAdapter = new CacheQueueStorageAdapter(true)

    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        await games.onApplicationBootstrap()
        await clocks.onApplicationBootstrap()
        await profiles.onApplicationBootstrap()
        await pg.onApplicationBootstrap()
        await draws.onApplicationBootstrap()

    })

    after(async function(){

        await games.onApplicationShutdown()
        await profiles.onApplicationShutdown()
        await pg.onApplicationShutdown()
        await draws.onApplicationShutdown()
        await clocks.onApplicationShutdown()
        await users.destroy()

    })

    it('Send draw request in a non existing game: should throw GameNotFoundError', async function(){

        try {
            await draws.issueDrawRequest(u1, 0)
            throw new Error('Impossible')
        } catch(ex) {
            expect(ex instanceof GameNotFoundError).true
        }

    })



    it('Send draw request in a non-participated game: should throw NotGameParticipantError', async function(){

        const game = await games.createGame('private')

        try {
            await draws.issueDrawRequest(u1, game.id)
            throw new Error('Impossible')
        } catch(ex) {
            expect(ex instanceof NotGameParticipantError).true
        }

    })

    it('Send draw request in a finished game: should throw GameFinishedError', async function(){

        const game = await games.createGame('private')
        await games.joinGame(game.id, u1,'w')
        await games.joinGame(game.id, u2, 'b')
        await games.resign(game.id, u1)

        try {
            await draws.issueDrawRequest(u1, game.id)
            throw new Error('Impossible')
        } catch(ex){
            expect(ex instanceof GameFinishedError).true
        }

        
    })

    let gameId : number

    it('Send draw request in a game eligible for draw requests: should succeed & deliver draw_offer event', async function(){

        const game = await games.createGame('private')
        await games.joinGame(game.id, u1, 'w')
        await games.joinGame(game.id, u2, 'b')

        gameId = game.id

        await draws.issueDrawRequest(u1, game.id)

        const events = await new Promise<DefaultEventItemType[]>((resolve) => {

            const consumer = new EventQueueConsumer(u2.toString(), queueAdapter)
            consumer.addListener('consumed', async (items) => {
                if(!items.length) return;
                await consumer.ackAll()
                consumer.shutdown()
                resolve(items)
            })
            consumer.init()

        })

        const offerEvent = events.find(e => e.type == 'draw_offer') as ChessDrawRequestEventType

        expect(offerEvent).not.undefined
        expect(offerEvent.data.gameId).eq(game.id)
        expect(offerEvent.data.atMove).eq(-1)
        // atMove indexing starts with -1 to allow draw requests before move with orderNum 0 (first move)

    })

    it('Make move in a previously draw-offered game: should invalidate previous offer at attempting to accept or decline it', async function(){

        if(!gameId) return this.skip()

        await games.makeMove(u1, gameId, 'e2e4')

        try {
            await draws.acceptDrawRequest(u2, gameId)
            throw new Error('Impossible')
        } catch(ex) {
            expect(ex instanceof DrawRequestInvalidatedError).true
        }

    })

    it('Send draw offer again: should succeed & deliver draw_offer event', async function(){

        if(!gameId) return this.skip()

        await draws.issueDrawRequest(u1, gameId)

        const events = await new Promise<DefaultEventItemType[]>((resolve) => {

            const consumer = new EventQueueConsumer(u2.toString(), queueAdapter)
            consumer.addListener('consumed', async (items) => {
                if(!items.length) return;
                await consumer.ackAll()
                consumer.shutdown()
                resolve(items)
            })
            consumer.init()

        })

        const offerEvent = events.find(e => e.type == 'draw_offer') as ChessDrawRequestEventType

        expect(offerEvent).not.undefined
        expect(offerEvent.data.gameId).eq(gameId)
        expect(offerEvent.data.atMove).eq(0)

    })

    it('Decline incoming draw request by other player: should succeed & deliver according draw_delined event to opponent', async function(){

        if(!gameId) return this.skip()

        await draws.declineDrawRequest(u2, gameId)

        const events = await new Promise<DefaultEventItemType[]>((resolve) => {

            const consumer = new EventQueueConsumer(u1.toString(), queueAdapter)
            consumer.addListener('consumed', async (items) => {
                if(!items.length) return;
                await consumer.ackAll()
                consumer.shutdown()
                resolve(items)
            })
            consumer.init()

        })

        const declinedEvent = events.find(e => e.type == 'draw_declined') as ChessDrawDeclinedEventType

        expect(declinedEvent).not.undefined
        expect(declinedEvent.data.gameId).eq(gameId)
        expect(declinedEvent.data.atMove).eq(0)

    })

    it('Send draw request again: should not be possible at the same board state', async function(){

        if(!gameId) return this.skip()

        try {
            await draws.issueDrawRequest(u1, gameId)
            throw new Error('Impossible')
        } catch(ex){
            expect(ex instanceof DrawRequestAlreadySentError).true
        }

    })

    it('Make move again & send draw offer: should succeed & deliver draw_offer event', async function(){

        if(!gameId) return this.skip()

        await games.makeMove(u2, gameId, 'e7e5')

        await draws.issueDrawRequest(u1, gameId)

        const events = await new Promise<DefaultEventItemType[]>((resolve) => {

            const consumer = new EventQueueConsumer(u2.toString(), queueAdapter)
            consumer.addListener('consumed', async (items) => {
                if(!items.length) return;
                await consumer.ackAll()
                consumer.shutdown()
                resolve(items)
            })
            consumer.init()

        })

        const offerEvent = events.find(e => e.type == 'draw_offer') as ChessDrawRequestEventType

        expect(offerEvent).not.undefined
        expect(offerEvent.data.gameId).eq(gameId)
        expect(offerEvent.data.atMove).eq(1)


    })

    it('Accept draw offer by same player: should not be possible', async function(){

        if(!gameId) return this.skip()

        try {
            await draws.acceptDrawRequest(u1, gameId)
            throw new Error('Impossible')
        } catch(ex) {
            expect(ex instanceof DrawRequestNotFoundError).true
        }

    })

    it('Accept draw offer by opposing player: should finish game with drawn status', async function(){

        if(!gameId) return this.skip()

        await draws.acceptDrawRequest(u2, gameId)

        await Promise.all([u1,u2].map(userId => {

            return new Promise((resolve) => {

                const consumer = new EventQueueConsumer(userId.toString(), queueAdapter)
                consumer.addListener('consumed', async (items) => {
                    if(!items.length) return;
                    const finishEvent = items.find(e => e.type == 'game_finished')
                    if(finishEvent) {
                        await consumer.ackAll()
                        consumer.shutdown()
                        resolve(finishEvent)
                    }
                    
                })
                consumer.init()

            })

        }))

    })

    describe('Draws in matchmaking', () => {

        const lb = new LeaderboardsProvider(profiles)
        const pw = new PaywallProvider()

        const mm = new MatchmakingProvider(games, clocks, pw)

        before(async function(){

            process.env.DISABLE_MATCHMAKING_PAYWALL = '1'
            await lb.onApplicationBootstrap()
            await pw.onApplicationBootstrap()
            await mm.onApplicationBootstrap()

        })

        after(async function(){

            delete process.env.DISABLE_MATCHMAKING_PAYWALL
            await mm.onApplicationShutdown()
            await pw.onApplicationShutdown()
            await lb.onApplicationShutdown()

        })

        let gameId: number

        it('Create matchmaking game between two players', async function(){

            const [game] = await Promise.all([
                mm.createMatchmakingGame([u1, u2], [0,0]),
                consumeEventQueue(u1),
                consumeEventQueue(u2)
            ])
            gameId = game


        })
        it('Send draw request by player & approve by another: should finish game and update ratings due to draw result', async function(){

            if(!gameId) return this.skip()

            // clear initial events queues
            await Promise.all([
                consumeEventQueue(u1, 100), consumeEventQueue(u2, 100)
            ])

            await draws.issueDrawRequest(u1, gameId)

            await draws.acceptDrawRequest(u2, gameId)

            const [events1, events2] = await Promise.all([
                consumeEventQueue(u1), consumeEventQueue(u2)
            ])

            for(let [userId, events] of [
                [u1, events1] as [userId: number, events: GameEvent<string, any>[]],
                [u2, events2] as [userId: number, events: GameEvent<string, any>[]]
            ]) {

                const finishEvt = events.find(
                    e => e.type == 'game_finished'
                ) as GameFinishedEventType

                expect(finishEvt).not.undefined
                const finishData = finishEvt.data
                expect(finishData.result).eq('draw')
                expect(finishData.reason).eq('approved_draw')

                let ratingEvt = events.find(
                    e => e.type == 'rating_shift'
                )! as RatingShiftEventType

                if(!ratingEvt) {
                    // try to consume more events in case delivery is delayed
                    const continued = await consumeEventQueue(userId, 100)
                    ratingEvt = continued.find(
                        e => e.type == 'rating_shift'
                    )! as RatingShiftEventType
                }

                expect(ratingEvt).not.undefined

                const ratingData = ratingEvt.data
                expect(ratingData.from).lt(ratingData.to)

            }

        })

    })


})