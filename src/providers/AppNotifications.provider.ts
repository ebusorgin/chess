import { OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { AppNotificationsFactory } from "./factory/AppNotifications.factory";
import { FriendshipsFactory } from "./factory/Friendships.factory";
import { EventQueueDispatcher } from "../modules/events/EventQueueDispatcher.module";
import { CacheQueueStorageAdapter } from "../modules/events/adapters/Cache.QueueStorageAdapter";
import { CacheClient } from "../modules/CacheClient.module";
import { AppNotificationDefaultType, AppNotificationEvent, IAppNotification } from "../types/model/AppNotification.model";
import { IFriendRequestNotification } from "../types/model/notifications/FriendRequestNotification.model";
import { ProfilesFactory } from "./factory/Profiles.factory";
import { IFriendRequest, IFriendship } from "../types/model/Friendships.model";
import { DbAppNotification } from "../model/db/AppNotification.dbmodel";
import { APP_NOTIFICATIONS_STORE_TTL } from "../constants/AppNotifications.constants";
import { AppNotificationsMessaging } from "./events/AppNotifications.events";
import './events/bridge/FriendRequestNotifications.events'
import './events/bridge/GameInvitesNotifications.events'
import { randomUUID } from "crypto";

const DEFAULT_CACHE_TTL = 600 // 10 min

export class AppNotificationsProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private notifications: AppNotificationsFactory
    private event_dispather: EventQueueDispatcher
    private cache: CacheClient
    private friends: FriendshipsFactory
    private profiles: ProfilesFactory
    private messaging: AppNotificationsMessaging
    private msg_unsub?: () => void

    constructor(){
        this.notifications = new AppNotificationsFactory()
        this.event_dispather = new EventQueueDispatcher(
            new CacheQueueStorageAdapter()
        )
        this.cache = new CacheClient()
        this.friends = new FriendshipsFactory()
        this.profiles = new ProfilesFactory()
        this.messaging = new AppNotificationsMessaging()
    }

    async onApplicationBootstrap() {
        await this.cache.connect()
        await this.event_dispather.init()
        await this.notifications.init()
        await this.friends.init()
        await this.profiles.init()

        this.setupInternalMessaging()

    }

    private setupInternalMessaging(){

        const sub = this.messaging.subscribe(async n => {

            switch(n.action) {

                case 'create':
                    await this.sendNotification(n.userId, n)
                    break;
                case 'update':
                    await this.updateNotification(
                        n.userId, n.type, n.subject_id!, n.data
                    )
                    break;

            }
            
        })
        this.msg_unsub = () => sub.unsubscribe()

    }

    async onApplicationShutdown(signal?: string) {

        if(this.msg_unsub) this.msg_unsub()

        await this.event_dispather.shutdown()
        await this.notifications.destroy()
        await this.friends.destroy()
        await this.profiles.destroy()
        await this.cache.close()
    }

    private async restoreFriendRequestsNotifications(userId: number, friend_requests_in: IFriendRequest[]) {

        return await Promise.all(
            friend_requests_in.map(async fr => {

                const n : IAppNotification<IFriendRequestNotification> = {
                    id: 0, type: 'friend_request', iat: fr.iat,
                    subject_id: fr.from,
                    data: {
                        from: await this.profiles.getUserProfile(fr.from),
                        accepted: false,
                        rejected: false
                    }
                }

                return await this.notifications.storeNotification(userId, n)

            })
        )

    }

    private async restoreAcceptedFriendRequests(userId: number, friendships: IFriendship[]){

        return await Promise.all(
            friendships.map(async fr => {

                const friendId = userId == fr.userId ? fr.with : fr.userId

                const n: IAppNotification<IFriendRequestNotification> = {
                    id: 0, type: 'friend_request', iat: fr.createdAt,
                    subject_id: friendId,
                    data: {
                        from: await this.profiles.getUserProfile(friendId),
                        accepted: true,
                        rejected: false,
                    }
                }

                return await this.notifications.storeNotification(userId, n)

            })
        )

    }

    private async setupNotificationEpochStartBreakpoint(userId: number, iat: number) {

        return await this.notifications.storeNotification(userId, {
            id: 0, type: 'start', data: {}, iat, subject_id: 0
        })

    }

    private async restoreNotifications(userId: number){

        const friend_requests_in = await this.friends.getPendingRequests(userId, 'in', 0, 100),
            friends_accepted = await this.friends.getFriendshipsList(userId, 0, 100),
            notifications = (
                await Promise.all([
                    this.restoreFriendRequestsNotifications(userId, friend_requests_in),
                    this.restoreAcceptedFriendRequests(userId, friends_accepted)
                ])
            ).flat()

        const first = notifications.sort((n1, n2) => n1.iat < n2.iat ? -1 : 1)[0]

        await this.setupNotificationEpochStartBreakpoint(userId, first ? first.iat : Date.now())

        return notifications.filter(n => n.type != 'start' && n.iat >= Date.now() - APP_NOTIFICATIONS_STORE_TTL)

    }

    async getNotifications(userId: number) {

        let cached = await this.cache.get<DbAppNotification[]>('notif:'+userId)

        if(cached) return cached.map(r => this.notifications.tranformToAppNotification(r))
            .sort((n1, n2) => n1.id! > n2.id! ? -1 : 1)

        const start = await this.notifications.getNotifications(userId, 'start')

        let result: DbAppNotification[] = []

        if(!start) result = await this.restoreNotifications(userId)
        else result = await this.notifications.getNotifications(userId)

        result = result.sort((n1, n2) => n1.id > n2.id ? -1 : 1)

        await this.cache.set('notif:'+userId, result, DEFAULT_CACHE_TTL)

        return result.map(r => this.notifications.tranformToAppNotification(r))

    }

    async countNewNotifications(userId: number, afterId: number) {

        return await this.notifications.countNewNotifications(userId, afterId)

    }

    async sendNotification(userId: number, notification: IAppNotification) {

        const entry = await this.notifications.storeNotification(userId, notification)

        let cached = await this.cache.get<DbAppNotification[]>('notif:'+userId)

        if(cached) {
            cached.push(entry)
            await this.cache.set('notif:'+userId, cached, DEFAULT_CACHE_TTL)
        }

        const evt : AppNotificationEvent = {
            id: randomUUID(),
            type: 'notification',
            data: { ...entry, data: JSON.parse(entry.data) }
        }

        await this.event_dispather.dispatch(userId.toString(), [evt])

        return entry
        
    }

    async updateNotification<NotificationDataType = AppNotificationDefaultType>(
        userId: number,
        type: string,
        subject_id: number,
        data: NotificationDataType
    ){

        const entries = await this.notifications.updateNotifications(userId, type, subject_id, data)

        let cached = await this.cache.get<DbAppNotification[]>('notif:'+userId)

        if(!cached) {
            cached = await this.notifications.getNotifications(userId)
            await this.cache.set('notif:'+userId, cached, DEFAULT_CACHE_TTL)
            return
        }

        for(let entry of entries)
        if(entry) {

            cached.map(e => {
                if(e.type != type || e.subject_id != subject_id) return
                e.data = JSON.stringify(data)
            })

        }

        await this.cache.set('notif:'+userId, cached, DEFAULT_CACHE_TTL)

    }

}