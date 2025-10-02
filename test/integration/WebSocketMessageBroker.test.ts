import 'mocha'
import { WebSocketMessageBrokerProvider } from '../../src/providers/WebSocketService.provider'
import { WebSocket } from 'ws';
import { expect } from 'chai';
import { createJWTAuthToken } from '../../src/providers/guards/JWTAuth.provider';
import { CacheQueueStorageAdapter } from '../../src/modules/events/adapters/Cache.QueueStorageAdapter';
import { GameEvent } from '../../src/types/events/GameEvent.types';
import { randomUUID } from 'crypto';
import { WsServerEventMessage } from '../../src/model/schema/asyncapi/events/Common.schema';
import { ServiceMessaging } from '../../src/modules/events/mq/ServiceMessaging.module';
import { connectWebSocketClient, consumeWebSocketMessages } from './helpers/WebSocketClient';
import { UsersFactory } from '../../src/providers/factory/Users.factory';
import { GameFlowHandlersProvider } from '../../src/providers/GameFlowHandlers.provider';
import { PaywallProvider } from '../../src/providers/Paywall.provider';

describe('WebSocketEventBroker integration tests', () => {

    const users = new UsersFactory()

    const broker = new WebSocketMessageBrokerProvider()

    let u1: number

    before(async function(){
        await users.init()

        u1 = (await users.createUser()).id

        await broker.onApplicationBootstrap()
    })

    after(async function(){
        await broker.onApplicationShutdown()
        await users.destroy()
    })

    describe('Auth flow', () => {

        let client : WebSocket

        after(async function(){
            if(client) client.close()
        })

        it('Connect to websocket server: should succeed', async function(){

            client = await connectWebSocketClient()

        })

        it('Send arbitrary message to server: should error', async function(){

            const [response] : { type: string, error: string }[] = await new Promise((resolve) => {

                consumeWebSocketMessages<{ type: string, error: string }>(client)
                    .then((msgs) => resolve(msgs))

                client.send(JSON.stringify({ type: 'arbitrary' }))

            })

            expect(response.type).eq('auth_error')
            expect(response.error).contain('Cannot receive commands')

        })

        it('Send auth request with corrupt token: should respond with `auth_error`', async function(){

            const [response] : { type: string, error: string }[] = await new Promise((resolve) => {

                consumeWebSocketMessages<{ type: string, error: string }>(client)
                    .then((msgs) => resolve(msgs))

                    client.send(JSON.stringify({ type: 'auth', token: 'CORRUPT_TOKEN' }))

            })

            expect(response.type).eq('auth_error')
            expect(response.error).not.undefined

        })

        it('Send auth request to server: should respond with `hello` on successful auth', async function(){

            const [response] : { type: string }[] = await new Promise((resolve) => {

                consumeWebSocketMessages<{ type: string, error: string }>(client)
                    .then((msgs) => resolve(msgs))

                client.send(JSON.stringify({ type: 'auth', token: createJWTAuthToken(u1.toString()) }))

            })

            expect(response.type).eq('hello')

        })

        it('Initiate parallel connection: should respond with `auth_error` when restriction is enabled', async function(){

            process.env.WS_CONCURRENT_SESSIONS_RESTRICTION = '1'

            const client2 = await connectWebSocketClient()

            const consumed = await new Promise<{ type: string, error: string, code: string }[]>((resolve) => {

                consumeWebSocketMessages<{ type: string, error: string, code: string }>(client)
                    .then((msgs) => resolve(msgs))

                client2.send(JSON.stringify({ type: 'auth', token: createJWTAuthToken(u1.toString()) }))

            })
            
            const [auth_error] = consumed

            expect(auth_error).not.undefined

            expect(auth_error.type).eq('auth_error')
            expect(auth_error.code).eq('CONCURRENT_LOGIN')

        })

        describe('Events exchange', () => {

            const producer = new CacheQueueStorageAdapter<GameEvent<'dummy', {}>>(false)

            let eventId: string

            it('Produce event by other service: should deliver it to client', async function(){

                const serverEvent : GameEvent<'dummy', {}> = { type: 'dummy', id: randomUUID(), data: {} }

                const [[evt], result] = await Promise.all([
                    consumeWebSocketMessages(client),
                    producer.push(u1.toString(), [serverEvent])
                ])

                expect(evt).not.undefined
                expect(evt.id).eq(serverEvent.id)
                expect(evt.type).eq('event')
                expect(evt.body.type).eq('dummy')

                eventId = evt.id

            })

            it('Reconnect without ack: should deliver an event again', async function(){

                client.close()

                const evt: WsServerEventMessage = await new Promise((resolve) => {

                    connectWebSocketClient(async newClient => {

                        client = newClient
                        client.send(JSON.stringify({ type: 'auth', token: createJWTAuthToken(u1.toString()) }))
                        
                        const events = await consumeWebSocketMessages<WsServerEventMessage>(client)
                        resolve(events.find(e => e.type == 'event')!)

                    })

                })

                expect(evt).not.undefined
                expect(evt.id).eq(eventId)
                expect(evt.type).eq('event')
                expect(evt.body.type).eq('dummy')
                

            })

            it('Send ack: should clear queue from latest event', async function(){

                client.send(JSON.stringify({ type: 'ack', event_id: eventId }))

                await new Promise(r => setTimeout(r, 20))

                const queueLen = await producer.countPending(u1.toString())
                expect(queueLen).eq(0)

            })

        })

        describe('Connection events in service messaging', () => {

            const mq = new ServiceMessaging()

            before(async function(){

                await mq.connection()

            })

            after(async function(){

                await mq.dispose()

            })

            it('Subscribe to player_connect queue: should deliver latest connection events', async function(){

                const events = await new Promise<{ userId: number }[]>(async (resolve, reject) => {

                    let msgs : { userId: number }[] = [],
                        finalize = setTimeout(() => {
                            cancel()
                            reject(new Error('No events delivered through player_connect queue'))
                        }, 1_000)

                    const cancel = await mq.subscribeToQueue<{ userId: number }>(
                        'player_connect',
                        async msg => {
                            msgs.push(msg)
                            clearTimeout(finalize)
                            finalize = setTimeout(() => {
                                cancel()
                                resolve(msgs)
                            }, 10)
                        },
                        'player_connect_dlq'
                    )

                })

                expect(events.length).gte(1)

            })

            it('Subscribe to player_dc queue: should deliver latest disconnect events', async function(){

                const events = await new Promise<{ userId: number }[]>(async (resolve, reject) => {

                    let msgs : { userId: number }[] = [],
                        finalize = setTimeout(() => {
                            cancel()
                            reject(new Error('No events delivered through player_connect queue'))
                        }, 1_000)

                    const cancel = await mq.subscribeToQueue<{ userId: number }>(
                        'player_dc',
                        async msg => {
                            msgs.push(msg)
                            clearTimeout(finalize)
                            finalize = setTimeout(() => {
                                cancel()
                                resolve(msgs)
                            }, 10)
                        },
                        'player_dc_dlq'
                    )

                })

                expect(events.length).gte(1)

            })

        })

    })

    describe('Acknowlegement before auth', () => {

        let client : WebSocket

        const games = new GameFlowHandlersProvider(),
            pw = new PaywallProvider()


        before(async function(){

            await Promise.all([
                games.onApplicationBootstrap(),
                pw.onApplicationBootstrap(),
            ])

            client = await connectWebSocketClient()

        })

        after(async function(){

            client.close()

            await Promise.all([
                games.onApplicationShutdown(),
                pw.onApplicationShutdown(),
            ])

        })





        let client2 : WebSocket



        it('Authorize & receive events: should not include events recently acknowledged without auth', async function(){

            client2 = await connectWebSocketClient()

            const consumedAtAuth = await new Promise<{ type: string, error: string, code: string }[]>((resolve) => {

                consumeWebSocketMessages<{ type: string, error: string, code: string }>(client2)
                    .then((msgs) => resolve(msgs))

                client2.send(JSON.stringify({ type: 'auth', token: createJWTAuthToken(u1.toString()) }))

            })

            client2.close()

            expect(consumedAtAuth.find(e => e.type == 'event')).undefined
            expect(consumedAtAuth.find(e => e.type == 'hello')).not.undefined

        })

    })

})