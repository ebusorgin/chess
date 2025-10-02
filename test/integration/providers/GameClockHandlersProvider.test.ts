import 'mocha'
import { GameClockHandlersProvider } from '../../../src/providers/GameClockHandlers.provider'
import { GameFlowHandlersProvider } from '../../../src/providers/GameFlowHandlers.provider'
import { ScheduledTasksManager } from '../../../src/providers/misc/ScheduledTasks.provider'
import { WebSocketMessageBrokerProvider } from '../../../src/providers/WebSocketService.provider'
import { PaywallProvider } from '../../../src/providers/Paywall.provider'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { WebSocket } from 'ws'
import { connectWebSocketClient, consumeWebSocketMessages, sendWSAuthRequest } from '../helpers/WebSocketClient'
import { expect } from 'chai'
import { WsClockUpdateEvent } from '../../../src/model/schema/asyncapi/events/GameClockUpdate.schema'
import { WsGameFinishedEvent } from '../../../src/model/schema/asyncapi/events/GameFinished.schema'
import { MatchmakingProvider } from '../../../src/providers/Matchmaking.provider'
import { ChessGamePosition } from '../../../src/types/model/ChessGame.model'
import { WsGameCreatedEvent } from '../../../src/model/schema/asyncapi/events/GameCreated.schema'
import { WsPlayerDisconnectedEvent } from '../../../src/model/schema/asyncapi/events/PlayerDisconnected.schema'
import { WsPlayerConnectedEvent } from '../../../src/model/schema/asyncapi/events/PlayerConnected.schema'
import { consumeEventQueue } from '../helpers/EventConsumers'
import { GameFinishedEvent } from '../../../src/types/events/event_types/GameFinished.event'

describe('GameClockHandlersProvider integration tests', () => {

    const games = new GameFlowHandlersProvider(),
        stm = new ScheduledTasksManager(),
        ws = new WebSocketMessageBrokerProvider(),
        profiles = new ProfileDataProvider(),
        users = new UsersFactory(),
        pw = new PaywallProvider()

    const clocks = new GameClockHandlersProvider(games, stm)

    let userId: number, client: WebSocket

    before(async function(){

        process.env.DEBUG_DELAYED_ACTIONS = '1'
        process.env.DISABLE_AI_PAYWALL = '1'
        process.env.DISABLE_MATCHMAKING_PAYWALL = '1'
        process.env.MIN_MOVES_FOR_NON_INTERRUPTED_GAME = '0'

        await users.init()
        await profiles.onApplicationBootstrap()
        await ws.onApplicationBootstrap()
        await games.onApplicationBootstrap()
        await clocks.onApplicationBootstrap()
        await pw.onApplicationBootstrap()

        const user = await users.createUser()
            userId = user.id
            client = await connectWebSocketClient(sendWSAuthRequest(userId))

    })

    after(async function(){

        delete process.env.DEBUG_DELAYED_ACTIONS
        delete process.env.DISABLE_AI_PAYWALL
        delete process.env.DISABLE_MATCHMAKING_PAYWALL
        delete process.env.MIN_MOVES_FOR_NON_INTERRUPTED_GAME

        await Promise.all([
            ws.onApplicationShutdown(),
            games.onApplicationShutdown(),
            clocks.onApplicationShutdown(),
            users.destroy(),
            profiles.onApplicationShutdown(),
            pw.onApplicationShutdown()
        ])

        client && client.readyState != client.CLOSED && client.close()

    })

    describe('Matchmaking: clock updates & clocks freezing on disconnect', () => {

        const mm = new MatchmakingProvider(games, clocks, pw)

        let user2Id: number, client2: WebSocket

        before(async function(){

            user2Id = (await users.createUser()).id

            await mm.onApplicationBootstrap()

            await Promise.all([
                consumeEventQueue(userId),
                consumeEventQueue(user2Id)
            ])

            !client || client.readyState != client.OPEN ? client = await connectWebSocketClient(sendWSAuthRequest(userId)) : null
            !client2 || client2.readyState != client2.OPEN ? client2 = await connectWebSocketClient(sendWSAuthRequest(user2Id)) : null

        })

        after(async function(){

            // wait for background updates to proceed
            await new Promise(r => setTimeout(r, 500))

            client && client.readyState != client.CLOSED && client.close()
            client2 && client2.readyState != client2.CLOSED && client2.close()
            
            await mm.onApplicationShutdown()

        })

        describe('Clock freeeze on disconnect & unfreeze on reconnect', () => {

            let gameId : number, p1ps: ChessGamePosition, p2ps: ChessGamePosition

            before(async function(){

                await Promise.all([
                    consumeEventQueue(userId),
                    consumeEventQueue(user2Id)
                ])

                !client || client.readyState != client.OPEN ? client = await connectWebSocketClient(sendWSAuthRequest(userId)) : null
                !client2 || client2.readyState != client2.OPEN ? client2 = await connectWebSocketClient(sendWSAuthRequest(user2Id)) : null

            })

            after(async function(){

                client && client.readyState != client.CLOSED && client.close()
                client2 && client2.readyState != client2.CLOSED && client2.close()

            })
            
            after(async function(){

                if(gameId) await games.resign(gameId, userId)

            })

            it('Create matchmaking game: should deliver initial clocks to both players', async function(){

                const [gid, events1, events2] = await Promise.all([
                    mm.createMatchmakingGame([userId, user2Id], [0,0]),
                    consumeWebSocketMessages(client),
                    consumeWebSocketMessages(client2)
                ])

                expect(gid).above(0)

                const clock1 = events1.find(
                        e => e.body && e.body.type == 'clock'
                    )! as WsClockUpdateEvent,
                    clock2 = events2.find(
                        e => e.body && e.body.type == 'clock'
                    )! as WsClockUpdateEvent
                
                expect(clock1).not.undefined
                expect(clock2).not.undefined

                const clock1Data = clock1.body.data,
                    clock2Data = clock2.body.data

                expect(clock1Data.next).eq(clock2Data.next).eq('w')
                expect(clock1Data.gameId).eq(clock2Data.gameId).eq(gid)

                gameId = gid

                const p1gc = events1.find(
                        e => e.body && e.body.type == 'game_created'
                    )! as WsGameCreatedEvent,
                    p2gc = events2.find(
                        e => e.body && e.body.type == 'game_created'
                    )! as WsGameCreatedEvent

                expect(p1gc).not.undefined
                expect(p2gc).not.undefined

                p1ps = p1gc.body.data.playingAs
                p2ps = p2gc.body.data.playingAs

            })

            let moveMade : boolean

            it('Make move by white player: should update clocks & deliver to both players', async function(){

                if(!gameId || !p1ps || !p2ps) return this.skip()

                // drain previous events
                await Promise.all([
                    consumeEventQueue(userId),
                    consumeEventQueue(user2Id)
                ])

                const [_, events1, events2] = await Promise.all([
                    games.makeMove(p1ps == 'w' ? userId : user2Id, gameId, 'e2e4'),
                    consumeWebSocketMessages(client),
                    consumeWebSocketMessages(client2)
                ])

                for(let events of [events1, events2]){
                    const clock = events.find(
                        e => e.body && e.body.type == 'clock'
                    )! as WsClockUpdateEvent
                    expect(clock).not.undefined
                    const clockData = clock.body.data
                    expect(clockData.next).eq('b')
                    expect(clockData.gameId).eq(gameId)

                }

                const clock = (await clocks.getClock(gameId))!
                expect(clock).not.undefined
                expect(clock.next).eq('b')
                expect(!clock.frozenAt.b).true
                expect(!clock.frozenAt.w).true
                expect(clock.w).gte(clock.b) // increased when move has been made

                moveMade = true

            })

            let dcDelivered: boolean, dcAt: number, beforeFreeze: number

            it('Disconnect by one of the players: should deliver player_disconnected to opponent & freeze clock', async function(){

                if(!gameId || !p1ps || !p2ps || !moveMade) return this.skip()

                dcAt = Date.now()

                // consume messages by client2 if any exist
                await consumeWebSocketMessages(client2, 100)

                const [ result, events ] = await Promise.all([
                    client.close(),
                    consumeWebSocketMessages(client2)
                ])

                const playerDc = events.find(
                    e => e.body && e.body.type == 'player_disconnected'
                )! as WsPlayerDisconnectedEvent

                expect(playerDc).not.undefined
                const playerDcData = playerDc.body.data

                expect(playerDcData.gameId).eq(gameId)
                expect(playerDcData.userId).eq(userId)
                expect(playerDcData.exp).above(0)

                dcDelivered = true
                const clock = (await clocks.getClock(gameId))!
                beforeFreeze = clock.b

            })

            it(
                'Reconnect by previously disconnected player after half freeze timeout: should deliver player_connected to opponent, '+
                'unfreeze clock with clock update event & preserve clock during freeze wait time',
                async function(){

                    if(!dcDelivered || !dcAt || !beforeFreeze) return this.skip()

                    await new Promise(r => setTimeout(r, clocks.clockFreezeTimeout / 2))

                    // consume messages by client2 if any exist
                    await consumeWebSocketMessages(client2, 100)

                    const [newClient, opponentEvents] = await Promise.all([
                        connectWebSocketClient(sendWSAuthRequest(userId)),
                        consumeWebSocketMessages(client2)
                    ])

                    client = newClient

                    const playerConnect = opponentEvents.find(
                        e => e.body && e.body.type == 'player_connected'
                    )! as WsPlayerConnectedEvent

                    expect(playerConnect).not.undefined
                    
                    const playerConnectData = playerConnect.body.data

                    expect(playerConnectData.gameId).eq(gameId)
                    expect(playerConnectData.userId).eq(userId)

                    const clockUpateEvent = opponentEvents.find(
                        e => e.body && e.body.type == 'clock'
                    )! as WsClockUpdateEvent

                    expect(clockUpateEvent).not.undefined

                    const clock = (await clocks.getClock(gameId))!
                    expect(clock).not.undefined
                    expect(!clock.frozenAt.w).true
                    expect(!clock.frozenAt.b).true
                    expect(clock.next).eq('b')
                    expect(beforeFreeze - clock.b).lt(clocks.clockFreezeTimeout / 2)

                }
            )

        })

        describe('Clock freeze on disconnect & game finish on freeze timeout expiry', () => {

            let gameId: number

            before(async function(){

                await Promise.all([
                    consumeEventQueue(userId),
                    consumeEventQueue(user2Id)
                ])

                !client || client.readyState != client.OPEN ? client = await connectWebSocketClient(sendWSAuthRequest(userId)) : null
                !client2 || client2.readyState != client2.OPEN ? client2 = await connectWebSocketClient(sendWSAuthRequest(user2Id)) : null

            })

            after(async function(){

                client && client.readyState != client.CLOSED && client.close()
                client2 && client2.readyState != client2.CLOSED && client2.close()

            })

            it('Create online game: should deliver initial clocks', async function(){

                const [gid, e1, e2] = await Promise.all([
                    mm.createMatchmakingGame([userId, user2Id], [0,0]),
                    consumeWebSocketMessages(client),
                    consumeWebSocketMessages(client2)
                ])

                gameId = gid

                for(let events of [e1, e2]){

                    const clockEvt = events.find(
                        e => e.body && e.body.type == 'clock'
                    )! as WsClockUpdateEvent

                    expect(clockEvt).not.undefined
                    const clockData = clockEvt.body.data

                    expect(clockData.gameId).eq(gameId)
                    expect(clockData.next).eq('w')

                }

            })

            it('Disconnect by one of players & wait for freeze timeout: should finish game with disconnect_timeout reason', async function(){

                if(!gameId) return this.skip()

                consumeEventQueue(userId, 100) // clean up events queue in case of events delivery continuation from previous job

                const [dc, events] = await Promise.all([
                    client2.close(),
                    consumeWebSocketMessages(client)
                ])

                const playerDc = events.find(
                    e => e.body && e.body.type == 'player_disconnected'
                )! as WsPlayerDisconnectedEvent

                expect(playerDc).not.undefined
                const playerDcData = playerDc.body.data

                expect(playerDcData.gameId).eq(gameId)
                expect(playerDcData.userId).eq(user2Id)
                expect(playerDcData.exp).above(0)

                const [timeout, finishevents] = await Promise.all([
                    new Promise(r => setTimeout(r, clocks.clockFreezeTimeout + 500)),
                    consumeWebSocketMessages(client, clocks.clockFreezeTimeout + 500)
                ])

                const gameFinish = finishevents.find(
                    e => e.body && e.body.type == 'game_finished'
                )! as WsGameFinishedEvent

                expect(gameFinish).not.undefined

                const gfData = gameFinish.body.data

                expect(gfData.gameId).eq(gameId)
                expect(gfData.reason).eq('disconnect_timeout')
                expect(gfData.result).eq('win') // user 1 wins because user 2 disconnected

            })

            it('Reconnect by previously disconnected player: should have nothing to doo with already finished game', async function(){

                client2 = await connectWebSocketClient(sendWSAuthRequest(user2Id))
                
                const status = await games.getGameStatus(gameId)
                expect(status.finished).eq(true)

                const clock = await clocks.getClock(gameId)
                expect(clock).undefined

            })

        })

        describe('Clock freeze on both players disconnected', () => {

            describe('Reconnecting after both players disconnected', () => {

                let gameId: number

                before(async function(){

                    await Promise.all([
                        consumeEventQueue(userId),
                        consumeEventQueue(user2Id)
                    ])

                    !client || client.readyState != client.OPEN ? client = await connectWebSocketClient(sendWSAuthRequest(userId)) : null
                    !client2 || client2.readyState != client2.OPEN ? client2 = await connectWebSocketClient(sendWSAuthRequest(user2Id)) : null
    
                })
    
                after(async function(){
    
                    client && client.readyState != client.CLOSED && client.close()
                    client2 && client2.readyState != client2.CLOSED && client2.close()
    
                })

                it('Create online game: should deliver initial clocks', async function(){

                    const [gid, e1, e2] = await Promise.all([
                        mm.createMatchmakingGame([userId, user2Id], [0,0]),
                        consumeWebSocketMessages(client),
                        consumeWebSocketMessages(client2)
                    ])
    
                    gameId = gid
    
                    for(let events of [e1, e2]){
    
                        const clockEvt = events.find(
                            e => e.body && e.body.type == 'clock'
                        )! as WsClockUpdateEvent
    
                        expect(clockEvt).not.undefined
                        const clockData = clockEvt.body.data
    
                        expect(clockData.gameId).eq(gameId)
                        expect(clockData.next).eq('w')
    
                    }
    
                })
    
                it('Disconnect player one: should initiate frozen clocks coundown', async function(){

                    if(!gameId) return this.skip()

                    const [dc, events] = await Promise.all([
                        client.close(),
                        consumeEventQueue(user2Id)
                    ])

                    const playerDc = events.find(
                        e => e.type == 'player_disconnected'
                    )!
                    expect(playerDc).not.undefined

                })

                it('Disconnect player two: should continue pending clock countdown', async function(){

                    if(!gameId) return this.skip()

                    const [dc, events] = await Promise.all([
                        client2.close(),
                        consumeEventQueue(userId)
                    ])

                    const playerDc = events.find(
                        e => e.type == 'player_disconnected'
                    )!
                    expect(playerDc).not.undefined
                    expect(playerDc.data.gameId).eq(gameId)
                    expect(playerDc.data.userId).eq(user2Id)


                })

                it('Reconnect player one: should unfreeze player one clock and continue waiting for player two disconnect timeout', async function(){

                    if(!gameId) return this.skip()

                    client = await connectWebSocketClient(sendWSAuthRequest(userId))

                })

                it('Wait for disconnect timeout: should finish game with disconnect_timeout reason for player two as an only disconnected player', async function(){

                    if(!gameId) return this.skip()

                    const [timeout, events] = await Promise.all([
                        new Promise(r => setTimeout(r, clocks.clockFreezeTimeout + 500)),
                        consumeWebSocketMessages(client, clocks.clockFreezeTimeout + 500)
                    ])

                    const gameFinish = events.find(
                        e => e.body && e.body.type == 'game_finished'
                    )! as WsGameFinishedEvent

                    expect(gameFinish).not.undefined

                    const gfData = gameFinish.body.data

                    expect(gfData.gameId).eq(gameId)
                    expect(gfData.reason).eq('disconnect_timeout')
                    expect(gfData.result).eq('win') // user 1 wins because reconnected while user 2 is still missing from the game

                })


            })

            describe('Finishing games without any of players reconnected', () => {

                let gameId: number

                before(async function(){

                    await Promise.all([
                        consumeEventQueue(userId),
                        consumeEventQueue(user2Id)
                    ])

                    !client || client.readyState != client.OPEN ? client = await connectWebSocketClient(sendWSAuthRequest(userId)) : null
                    !client2 || client2.readyState != client2.OPEN ? client2 = await connectWebSocketClient(sendWSAuthRequest(user2Id)) : null
    
                })
    
                after(async function(){
    
                    client && client.readyState != client.CLOSED && client.close()
                    client2 && client2.readyState != client2.CLOSED && client2.close()
    
                })

                it('Create online game: should deliver initial clocks', async function(){

                    gameId = await mm.createMatchmakingGame([userId, user2Id], [0,0])

                    // wait for approx 100ms for all events to arrive into queues
                    await new Promise(r => setTimeout(r, 100))

                    const [e1, e2] = await Promise.all([
                        consumeEventQueue(userId),
                        consumeEventQueue(user2Id)
                    ])
    
                    for(let events of [e1, e2]){
    
                        const clockEvt = events.find(
                            e => e.type == 'clock'
                        )!
    
                        expect(clockEvt).not.undefined
                        const clockData = clockEvt.data
    
                        expect(clockData.gameId).eq(gameId)
                        expect(clockData.next).eq('w')
    
                    }
    
                })
    
                it('Disconnect player one: should initiate frozen clocks coundown', async function(){
                    if(!gameId) return this.skip()
                    const [dc, events] = await Promise.all([
                        client.close(),
                        consumeEventQueue(user2Id)
                    ])
                    const playerDc = events.find(
                        e => e.type == 'player_disconnected'
                    )!
                    expect(playerDc).not.undefined
                })

                it('Disconnect player two: should continue pending clock countdown', async function(){
                    if(!gameId) return this.skip()
                    const [dc, events] = await Promise.all([
                        client2.close(),
                        consumeEventQueue(userId)
                    ])
                    const playerDc = events.find(
                        e => e.type == 'player_disconnected'
                    )!
                    expect(playerDc).not.undefined
                })

                it('Wait for disconnect timeout: should finish game with disconnect_timeout reason for player one as first disconnected', async function(){
                    if(!gameId) return this.skip()

                    const [timeout, events] = await Promise.all([
                        new Promise(r => setTimeout(r, clocks.clockFreezeTimeout + 500)),
                        consumeEventQueue(userId, clocks.clockFreezeTimeout + 500)
                    ])

                    const gameFinish = events.find(
                        e => e.type == 'game_finished'
                    )!

                    expect(gameFinish).not.undefined

                    const gfData = gameFinish.data as GameFinishedEvent

                    expect(gfData.gameId).eq(gameId)
                    expect(gfData.reason).eq('disconnect_timeout')
                    expect(gfData.result).eq('loss')

                })

            })

        })

    })
    
})