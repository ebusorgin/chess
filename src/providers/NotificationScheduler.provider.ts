import { forwardRef, Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { PushMessagingProvider } from "./vendor/abstract/PushMessaging.provider";
import { IRecurringNotificationScheduleConfigEntry, IScheduledDataNotification, IScheduledNotification, IScheduledTextNotification } from "../types/model/notifications/ScheduledNotification.model";
import { ServiceMessaging } from "../modules/events/mq/ServiceMessaging.module";
import { CacheClient } from "../modules/CacheClient.module";
import { UsersFactory } from "./factory/Users.factory";
import { AsyncLock } from "../modules/AsyncLock.module";
import { NotificationTokensFactory } from "./factory/NotificationTokens.factory";
import { ExternalNotificationTokenValidationError } from "../types/errors/ExternalNotifications.errors";
import { RecurringNotificationsFactory } from "./factory/RecurringNotifications.factory";
import { InAppPurchasesFactory } from "./factory/InAppPurchases.factory";
import { readFileSync } from "fs";
import { join } from "path";
import { IPushNotificationImmediateMessageHandler } from "../types/model/notifications/push/PushNotifications.model";

const QUEUE_PROC_INTERVAL = 1_000
const QUEUE_PROC_TOTAL_LIMIT = 8_000 // a little lower than a current provider QPS limit for manouver
const QUEUE_PROC_BROADCAST_BATCH_LIMIT = 500
const QUEUE_PROC_MAX_EXPECTED_CHANNELS_PER_USER = 4

const NOTIFICATION_TOKEN_DEFAULT_TYPE = 'fcm'

@Injectable()
export class AppNotificationScheduler 
implements OnApplicationBootstrap, OnApplicationShutdown{

    private users: UsersFactory
    private tokens: NotificationTokensFactory
    private iap: InAppPurchasesFactory

    private mq: ServiceMessaging
    private mq_unsub?: (() => Promise<unknown>)
    private cache: CacheClient
    private active: boolean = true
    private shutdownLock: AsyncLock = new AsyncLock()

    constructor(
        @Inject(forwardRef(() => PushMessagingProvider))
        private msg: PushMessagingProvider
    ){
        this.users = new UsersFactory()
        this.tokens = new NotificationTokensFactory()
        this.iap = new InAppPurchasesFactory()
        this.mq = new ServiceMessaging()
        this.cache = new CacheClient()
    }

    async onApplicationBootstrap() {
        await Promise.all([
            this.users.init(),
            this.tokens.init(),
            this.iap.init()
        ])
        this.mq_unsub = await this.mq.subscribeToQueue(
            'push_notifications',
            this.handleDispatchedNotification.bind(this),
            'push_notifications_dlq'
        )
        this.processNotificationQueue()
    }

    async onApplicationShutdown(signal?: string) {
        if(this.mq_unsub) await this.mq_unsub()
        this.active = false
        await this.shutdownLock.acquire()
        await Promise.all([
            this.users.destroy(),
            this.tokens.destroy(),
            this.iap.destroy()
        ])
        this.shutdownLock.release()
    }

    private async handleDispatchedNotification(
        notification: IScheduledNotification
    ){

        if(
            !notification.includeOnlineUsers &&
            +notification.recipients.length
        ) {

            const activity = await this.users.getUsersOnline(notification.recipients),
                offlineUsers = activity.filter(a => !a.now).map(a => a.userId)

            if(!offlineUsers.length) return;

            notification.recipients = offlineUsers

        }

        if(notification.recipients.length > 0 && !notification.includePaidUsers) {

            const subs = await this.iap.getUsersActiveSubscriptions(notification.recipients.map(r => r.toString())),
                nosubs = notification.recipients
                    .filter(nr => !subs.find(s => s.app_user_id == nr.toString() && s.hasSubscription))

            notification.recipients = nosubs

        }

        if(notification.recipients.length > 0)
            await this.cache.rpush('notifications:queue', [notification])
    
    }

    private async processNotificationQueue(){

        await this.shutdownLock.acquire()
        if(!this.active) return this.shutdownLock.release()

        const start = Date.now()

        const queue = await this.cache.lpop<IScheduledNotification>('notifications:queue', QUEUE_PROC_TOTAL_LIMIT),
            pushback: IScheduledNotification[] = []

        let requests = 0
        if(queue.length > 0)
            console.log('Processing notification queue of', queue.length, 'notifications')
    
        try {

            for(let notification of queue) {

                if(requests > QUEUE_PROC_TOTAL_LIMIT) {

                    pushback.push(notification)
                
                } else {

                    switch(true) {
                        case !!notification.recipients && !!notification.recipients.length:
                            requests += await this.processImmediateDirectNotification(notification)
                            break
                        default:
                            throw new Error(
                                'Unsupported notification schedule parameters: '+
                                'recipients: '+JSON.stringify(notification.recipients),
                                { cause: notification }
                            )
                    }

                }

            }

            if(pushback.length > 0) await this.cache.rpush('notifications:queue', pushback)

            if(queue.length)
                console.log('Processed', requests, 'notifications in', Date.now() - start, 'ms; pushback:', pushback.length)

        } finally {
            this.shutdownLock.release()
            if(this.active)
                setTimeout(
                    this.processNotificationQueue.bind(this),
                    Math.max(0, QUEUE_PROC_INTERVAL - (Date.now() - start))
                )
        }
    }

    private async deliverNotification(
        notification: IScheduledNotification,
        tokens: string[]
    ) {

        const asText = notification as IScheduledTextNotification,
            asData = notification as IScheduledDataNotification

        switch(true) {
            case tokens.length == 0: return;
            case !!asText.title && !!asText.body && tokens.length == 1:

                return await this.msg.sendTextNotification(
                    tokens[0],
                    asText.title,
                    asText.body
                )

            case !!asText.title && !!asText.body && tokens.length >= 1:
                return await this.msg.sendBatchTextNotification(
                    tokens,
                    asText.title,
                    asText.body
                )
            case !!asData.data && tokens.length == 1:

                return await this.msg.sendDataNotification(
                    tokens[0],
                    asData.data
                )
                
            case !!asData.data && tokens.length >= 1:
                return await this.msg.sendBatchDataNotification(
                    tokens,
                    asData.data
                )
            default:
                throw new Error(
                    'Could not send notification: unsupported notification body type or token count',
                    { cause: { notification, tokens } }
                )
        }

    }

    private async processImmediateDirectNotification(notification: IScheduledNotification): Promise<number> {

        const userTokens = await this.tokens.getUserTokens(notification.recipients, NOTIFICATION_TOKEN_DEFAULT_TYPE)

        this.deliverNotification(notification, userTokens.map(t => t.value))
            .catch((ex) => {
                if(ex instanceof ExternalNotificationTokenValidationError) {
                    console.error('Invalid notification tokens:', ex.tokens, ':\n', ex.message)
                    this.invalidateUserTokens(ex.tokens)
                }
                else throw ex
            })

        return userTokens.length

    }

    private async invalidateUserTokens(tokens: string[]) {
    
        await this.tokens.invalidateTokens(tokens, NOTIFICATION_TOKEN_DEFAULT_TYPE)

    }

}

@Injectable()
export class RecurringNotificationScheduler 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private active: boolean = false
    private tokens: NotificationTokensFactory
    private recurring: RecurringNotificationsFactory
    private runtime_lock: AsyncLock = new AsyncLock()
    private dispatcher: AppNotificationDispatcher

    constructor(){
        this.tokens = new NotificationTokensFactory()
        this.recurring = new RecurringNotificationsFactory()
        this.dispatcher = new AppNotificationDispatcher()
    }

    async onApplicationBootstrap() {
        
        await this.tokens.init()
        await this.recurring.init()

        this.active = true
        this.procRecurringNotificationPlan()

    }

    async onApplicationShutdown(signal?: string) {
        this.active = false
        // await current runtime lock due to processing another notification plan
        await this.runtime_lock.acquire()
        this.runtime_lock.release()
        await this.tokens.destroy()
    }

    private getUniqueDailyHandlers(){

        const dailyHandlers = Array.from(new Set(
                this.recurring.config
                    .filter(c => c.time_interval == 'daily')
                    .map(c => c.handler)
            )).map((handler) => {
                return this.recurring.config.filter(c => c.handler == handler)
            })

        return dailyHandlers

    }

    private getEligibleDailyHandler(handlers: IRecurringNotificationScheduleConfigEntry[]) {

        const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24)),
            handlerId = dayOfYear % handlers.length,
            handler = handlers[handlerId]

        return handler

    }

    private async executeRecurringNotificationPlan(
        eligible: IRecurringNotificationScheduleConfigEntry
    ){

        const perChunk = Math.round(QUEUE_PROC_BROADCAST_BATCH_LIMIT / QUEUE_PROC_MAX_EXPECTED_CHANNELS_PER_USER)

        const { timeStartFrom, runningAt } = this.recurring.getHandlerRunningSchedules(eligible)

        let schedules = await this.recurring.pullRecurringSchedulesForUpdate(
            eligible.handler,
            timeStartFrom,
            runningAt,
            0,
            perChunk
        )

        if(!schedules.length) return

        while(schedules.length) {

            const content = eligible.content,
                notification: IScheduledNotification = {
                    recipients: schedules.map(s => s.userId),
                    iat: timeStartFrom,
                    ...content
                }

            this.dispatcher.dispatchNotification(notification as IScheduledTextNotification)

            let last = schedules[schedules.length - 1].userId
            
            console.log(
                'Dispatched notification plan for', eligible.handler, 'to', schedules.length, 'users; UID offset:', last
            )

            schedules = await this.recurring.pullRecurringSchedulesForUpdate(
                eligible.handler,
                timeStartFrom,
                runningAt,
                last,
                last + perChunk
            )

        }

        console.log('Done executing recurring notification plan for', eligible.handler)

    }

    private async procRecurringNotificationPlan(){

        if(!this.active) return

        await this.runtime_lock.acquire()

        try {

            const dailyHandlers = this.getUniqueDailyHandlers()

            for(let group in dailyHandlers) {
                const eligible = this.getEligibleDailyHandler(dailyHandlers[group])
                await this.executeRecurringNotificationPlan(eligible)
            }
        
        } finally {
            this.runtime_lock.release()
            setTimeout(() => this.procRecurringNotificationPlan(), 1_000)
        }

    }

}



export class AppNotificationDispatcher {

    private mq: ServiceMessaging
    private immediates_config: IPushNotificationImmediateMessageHandler[]

    constructor(){
        this.mq = new ServiceMessaging()
        this.immediates_config = JSON.parse(readFileSync(
            join(process.cwd(), 'artifacts', 'immediate_notifications.json')
        ).toString())
    }

    async dispatchNotification<NotificationType extends IScheduledTextNotification | IScheduledDataNotification>(
        notification: NotificationType
    ){
        await this.mq.sendMessage('push_notifications', notification, {
            default_dlq: 'push_notifications_dlq'
        })
    }

    getImmediateMessageContent(handler: string){
        return this.immediates_config.find(c => c.handler == handler)?.content
    }

    async dispatchImmediateNotification(handler: string, recipients: number[]){
        const content = this.getImmediateMessageContent(handler)
        if(!content) throw new Error('Could not find immediate message content for handler: '+handler)
        await this.dispatchNotification({
            recipients,
            iat: Date.now(),
            includePaidUsers: true,
            ...content
        })
    }

}