import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { IncomingMessage } from 'http'
import { CacheQueueStorageAdapter } from "../modules/events/adapters/Cache.QueueStorageAdapter";
import { Subject } from "rxjs";
import { WebSocketServer } from "../modules/WebSocketServer.module";
import { WebSocket, MessageEvent } from 'ws'
import { decode, verify } from "jsonwebtoken";
import { JWTAuthData } from "../types/auth/JWTAuth.types";
import { EventQueueConsumer } from "../modules/events/EventQueueConsumer.module";
import { GameEvent } from "../types/events/GameEvent.types";
import { CacheClient } from "../modules/CacheClient.module";
import { IUserActivityUpdate } from "../types/events/service/ActivityUpdates.events";
import { WEBSOCKET_HEARTBEAT_INTERVAL, WEBSOCKET_PING_PONG_INTERVAL, WEBSOCKET_PING_PONG_TIMEOUT, WEBSOCKET_PROPOSED_HEARTBEAT_TIMEOUT } from "../constants/ConnectionControl.constants";
import { ServiceMessaging } from "../modules/events/mq/ServiceMessaging.module";
import { randomUUID } from "crypto";
import { EventEmitter } from "node:events";
import {IDistributedWSLogEntry} from "../types/model/Logging.model";
import {LOG_WS_CHANNEL} from "../constants/Channels.constants";
import { ServiceConfigurationProvider } from "./Configuration.provider";

EventEmitter.defaultMaxListeners = 1000

const port = process.env.API_SERVER_WS_PORT!,
    port_override = +(process.argv.find(a => a.match(/^port\=/)) || 'port=')
        .replace('port=', ''),
    path = process.env.API_WS_PATH!,
    jwt_secret = process.env.JWT_AUTH_SECRET!

if(!+port) throw new Error('API_SERVER_WS_PORT env var not defined')
if(!path) throw new Error('API_WS_PATH env var not defined')
if(!jwt_secret) throw new Error('JWT_AUTH_SECRET env var not defined')

const VERIFY_AUTH_TOKEN_EXPIRY = false

const hasRestrictedParallelActivity = () => !!+process.env.WS_CONCURRENT_SESSIONS_RESTRICTION!

const WS_HEARBEAT_PACKET = JSON.stringify({ type:'heartbeat', exp: WEBSOCKET_PROPOSED_HEARTBEAT_TIMEOUT})

type SocketWithId = WebSocket & { sid: string }

@Injectable()
export class WebSocketMessageBrokerProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private _server: WebSocketServer
    public get server() { return this._server }

    private event_storage_adapter: CacheQueueStorageAdapter<GameEvent<string, Object>>
    private indef_subscribers_consumer: EventQueueConsumer<GameEvent<string, Object>>
    private cache: CacheClient
    private mq: ServiceMessaging

    constructor(){
        this.event_storage_adapter = new CacheQueueStorageAdapter(true)
        this.indef_subscribers_consumer = new EventQueueConsumer('0', this.event_storage_adapter)
        this._server = new WebSocketServer(path, port_override || +port)
        this.cache = new CacheClient()
        this.heartbeatInterval = setInterval(() => this.heartbeat.next(), WEBSOCKET_HEARTBEAT_INTERVAL)
        this.mq = new ServiceMessaging()
    }

    async onApplicationBootstrap() {
        await this.event_storage_adapter.init()
        await this.indef_subscribers_consumer.init()
        this.server.wsServer.addListener('connection', (socket, request) => {
            this.setupCommunicationChannel(socket, request)
        })
        this.server.init()
    }

    private onShutdown = new Subject<void>();
    private heartbeat = new Subject<void>();
    private heartbeatInterval : NodeJS.Timeout

    async onApplicationShutdown(signal?: string) {
        this.onShutdown.next()
        this.server.wsServer.removeAllListeners('connection')
        this.server.close()
        this.indef_subscribers_consumer.shutdown()
        await this.event_storage_adapter.close()
        clearInterval(this.heartbeatInterval)
        await this.mq.dispose()
    }

    private setupCommunicationChannel(socket: WebSocket, request: IncomingMessage){

        this.initAuthSequence(socket)

    }

    protected processMessage<MessageType extends {[key: string]: any}>(msg: MessageEvent) {

        const message = JSON.parse(msg.data.toString())
        return message as MessageType

    }

    protected produceAuthError(socket: WebSocket, error: string, code: string) {

        socket.send(JSON.stringify({ type: 'auth_error', error, code }))

    }

    protected produceDataFormatError(socket: WebSocket, error: string) {

        socket.send(JSON.stringify({
            type: 'bad_request',
            error
        }))

    }
        
    private initAuthSequence(socket: WebSocket) {

        const sid = randomUUID()
        ;(socket as SocketWithId).sid = sid

        const indefAckCancel = this.initIndefAckExchange(socket as SocketWithId)

        const authMessageHandler = (message: MessageEvent) => {

            try {

                const data = this.processMessage(message)

                if(data.type != 'auth' && data.type != 'ack')
                    return this.produceAuthError(
                        socket,
                        'Cannot receive commands other than `auth` before authentication is successful',
                        'AUTH_REQUIRED'
                    )
                else if(data.type != 'auth') return;

                const { token } = data

                try {
                    verify(token, jwt_secret)
                } catch(ex) {
                    return this.produceAuthError(socket, (ex as Error).message, 'AUTH_TOKEN_INVALID')
                }

                const decoded = decode(token) as JWTAuthData
                
                if(VERIFY_AUTH_TOKEN_EXPIRY && decoded.expiresAt <= new Date().getTime())
                    return this.produceAuthError(socket, 'JWT Auth token expired', 'AUTH_TOKEN_INVALID')

                socket.removeEventListener('message', authMessageHandler)
                indefAckCancel()
                this.initExchange(socket as SocketWithId, decoded.userId)

            } catch(ex) {

                this.produceDataFormatError(socket, (ex as Error).message)

            }

        }

        socket.addEventListener('message', authMessageHandler)

    }

    protected produceHelloMessage(socket: WebSocket) {

        socket.send(JSON.stringify({ type: 'hello' }))

    }

    private logMessage(type: string, userId: string, value: any, connectionId: string) {
        if (!+process.env.LOG_WS!) return;

        this.cache.publish<IDistributedWSLogEntry>(LOG_WS_CHANNEL, {
            log_type: "ws",
            userId,
            connectionId,
            type,
            message: value,
            timestamp: Date.now(),
        });
    }


    private initHeartbeat(socket: SocketWithId, userId: string) {
        const hbSub = this.heartbeat.subscribe(() => {
            socket.send(WS_HEARBEAT_PACKET)
            this.logMessage('hb', userId, null, socket.sid)
        })
        socket.addEventListener('close', () => {
            hbSub.unsubscribe()
        })
    }

    private produceServerEventMessage(socket: SocketWithId, event: GameEvent<string, Object>, userId: string) {

        const body : Omit<GameEvent<string, Object>, 'id'> & { id?: string } = {...event}
        delete body.id

        const wsEvent = {
            type: 'event', id: event.id, body
        }

        socket.send(JSON.stringify(wsEvent))

        this.logMessage('out', userId, wsEvent, socket.sid)

    }

    private async updateUserOnlineStatus(userId: number, connectionId: string, type: 'online' | 'offline') {

        const update : IUserActivityUpdate = { userId, type, connectionId }

        await this.cache.publish('activity', update)
        if(type == 'online')
            await this.mq.sendMessage('player_connect', { userId }, { default_dlq: 'player_connect_dlq' })
        else
            await this.mq.sendMessage('player_dc', { userId }, { default_dlq: 'player_dc_dlq' })

    }

    protected async initExchange(socket: SocketWithId, userId: string) {

        if(!!+process.env.LOG_WS!) {
            socket.addEventListener('message', (msg) => {
                this.logMessage('in', userId, msg.data, socket.sid)
            })
        }

        const consumer = new EventQueueConsumer<GameEvent<string, Object>>(userId, this.event_storage_adapter)

        consumer.addListener('consumed', (events) => {

            events.map(event => this.produceServerEventMessage(socket, event, userId))

        })

        await consumer.init()

        const shutdownSub = this.onShutdown.subscribe(() => {
            shutdownSub.unsubscribe()
            consumer.shutdown()
        })

        socket.addEventListener('close', (closeEvent) => {
            this.updateUserOnlineStatus(+userId, socket.sid, 'offline')
            shutdownSub.unsubscribe()
            consumer.shutdown()
            socket.removeAllListeners('message')
            this.logMessage('dc', userId, closeEvent.code, socket.sid)
        })

        this.initAckExchange(socket, consumer)

        this.produceHelloMessage(socket)
        this.initHeartbeat(socket, userId)
        this.initPingPong(socket, userId)
        this.handleParallelActivity(socket, userId)
        this.handleRestrictionSignals(socket, userId)

        this.updateUserOnlineStatus(+userId, socket.sid, 'online')

    }

    protected async handleRestrictionSignals(socket: SocketWithId, userId: string) {

        const restrictionSub = await this.cache.subscribe('restrictions:'+userId, async (restriction: { type: string }) => {

            if(restriction.type == 'ban') {
                this.produceAuthError(socket, 'You have been banned from the platform', 'RESTRICTED')
                //this.closeChannel(socket, 1000 /*CLOSE_NORMAL*/)
            }

        })

        socket.on('close', () => {

            restrictionSub.cancel()

        })

    }

    protected async handleParallelActivity(socket: SocketWithId, userId: string) {

        if(hasRestrictedParallelActivity()) {

            await this.cache.publish('ws_parallel:'+userId, { connectionId: socket.sid })

            const parallelSub = await this.cache.subscribe('ws_parallel:'+userId, async (parallel: { connectionId: string }) => {

                if(parallel.connectionId != socket.sid)
                    this.produceAuthError(socket, 'Cannot have multiple connections open at the same time', 'CONCURRENT_LOGIN')

            })

            socket.on('close', () => {

                parallelSub.cancel()

            })

        }

        const activitySub = await this.cache.subscribe('activity', async (update: IUserActivityUpdate) => {

            if(
                update.type == 'offline' &&
                update.userId == +userId &&
                update.connectionId != socket.sid
            )
                this.updateUserOnlineStatus(+userId, socket.sid, 'online')

        })

        socket.on('close', () => {

            activitySub.cancel()

        })

    }

    protected initPingPong(socket: SocketWithId, userId: string) {

        if(+(process.env.WS_DISABLE_PINGPONG || 0 )) return

        let pingHandler : NodeJS.Timeout, timeoutHandler : NodeJS.Timeout

        socket.on('pong', () => {
            this.logMessage('pong', userId, null, socket.sid)
            if(timeoutHandler) clearTimeout(timeoutHandler)
            if(pingHandler) clearTimeout(pingHandler)
            pingHandler = setTimeout(() => {
                socket.ping()
                this.logMessage('ping', userId, null, socket.sid)
                timeoutHandler = setTimeout(() => {
                    this.logMessage('ping_pong_timeout', userId, null, socket.sid)
                    this.closeChannel(socket, 1002 /*CLOSE_PROTOCOL_ERROR*/)
                }, WEBSOCKET_PING_PONG_TIMEOUT)
            }, WEBSOCKET_PING_PONG_INTERVAL)
        })

        socket.addEventListener('close', () => {
            if(timeoutHandler) clearTimeout(timeoutHandler)
            if(pingHandler) clearTimeout(pingHandler)
        })

        socket.ping()
        this.logMessage('ping', userId, null, socket.sid)

    }

    protected initIndefAckExchange(socket: SocketWithId) {
        
        const listener = (event: MessageEvent) => {

            const data = this.processMessage(event)
            if(data.type != 'ack') return;
            this.indef_subscribers_consumer.ack(data.event_id)

        }

        socket.addEventListener('message', listener)

        return () => socket.removeEventListener('message', listener)

    }

    protected initAckExchange(socket: WebSocket, consumer: EventQueueConsumer) {

        socket.addEventListener('message', (event) => {

            try {

                const data = this.processMessage(event)
                if(data.type != 'ack') return;
                consumer.ack(data.event_id)

            } catch(ex) {

                this.produceDataFormatError(socket, `Client message malformed: ${JSON.stringify(event.data)}`)

            }

        })

    }

    protected closeChannel(socket: WebSocket, code: number, reason: string = 'SERVER_CLOSE') {

        socket.close(code)
        socket.emit('close', code, reason) // handle connection close events when closed server-side

    }

}