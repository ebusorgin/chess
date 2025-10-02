import { forwardRef, Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { FriendshipsFactory } from "./factory/Friendships.factory";
import { RatingsFactory } from "./factory/Ratings.factory";
import { ProfileDataProvider } from "./ProfileData.provider";
import { FriendRequestsMessaging, FriendResponsesMessaging } from "./events/FriendRequests.events";
import { ProfileSettingsFactory } from "./factory/ProfileSettings.factory";
import { AccessDeniedError } from "../types/errors/Access.errors";
import { RecordInvalidatedError } from "../types/errors/Idempotence.errors";
import { AppNotificationDispatcher } from "./NotificationScheduler.provider";
import { ServiceMessaging } from "../modules/events/mq/ServiceMessaging.module";
import { IAutoFriendRemovalRequest } from "../types/model/Friendships.model";

@Injectable()
export class FriendListProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private friendships: FriendshipsFactory
    private ratings: RatingsFactory
    private settings: ProfileSettingsFactory
    private requests_messaging: FriendRequestsMessaging
    private responses_messaging: FriendResponsesMessaging
    private notification_dispatcher: AppNotificationDispatcher
    private mq: ServiceMessaging
    private auto_friend_removal_queue_unsub?: () => Promise<unknown>

    constructor(
        private readonly profiles: ProfileDataProvider
    ){

        this.friendships = new FriendshipsFactory()
        this.ratings = new RatingsFactory()
        this.settings = new ProfileSettingsFactory()
        this.requests_messaging = new FriendRequestsMessaging()
        this.responses_messaging = new FriendResponsesMessaging()
        this.notification_dispatcher = new AppNotificationDispatcher()
        this.mq = new ServiceMessaging()

    }

    async onApplicationBootstrap() {
        await this.friendships.init()
        await this.settings.init()
        await this.ratings.init()
        this.auto_friend_removal_queue_unsub = await this.mq.subscribeToQueue(
            'auto_friend_removals', this.procAutoFriendshipRemoval.bind(this), 'auto_friend_removals_dlq'
        )
    }

    async onApplicationShutdown(signal?: string) {
        if(this.auto_friend_removal_queue_unsub) await this.auto_friend_removal_queue_unsub()
        await this.friendships.destroy()
        await this.settings.destroy()
        await this.ratings.destroy()
    }

    private async procAutoFriendshipRemoval(msg: IAutoFriendRemovalRequest) {

        const { userId, withUserId } = msg

        await this.removeFriendship(userId, withUserId)

    }

    async getFriendshipStatus(from: number, to: number) {

        const isFriend = await this.friendships.isFriendOf(from, to),
            pendingRequest = await this.friendships.hasPendingRequest(from, to)

        const profile = await this.profiles.getProfile(to)
        if(profile.hidden) return { isFriend: false, pendingRequest: 'none' as 'none' }

        return { isFriend, pendingRequest }

    }

    async getPendingRequests(userId: number, type: 'in' | 'out', page: number, items: number){

        const requests = await this.friendships.getPendingRequests(userId, type, page, items)
        
        return requests

    }

    async sendFriendRequest(from: number, to: number) {

        const targetProfile = await this.profiles.getProfile(to)
        if(!targetProfile || targetProfile.hidden) throw new RecordInvalidatedError(
            'User #'+to+' does not exist'
        )

        await this.friendships.sendRequest(from, to)
        const profile = await this.profiles.getProfile(from)
        if(profile) this.requests_messaging.send({
            fromProfile: profile, from, to, iat: Date.now()
        })

        this.notification_dispatcher.dispatchImmediateNotification('friend_request', [to])

    }

    async approveFriendRequest(by: number, from: number) {

        const fromProfile = await this.profiles.getProfile(from)
        const byProfile = await this.profiles.getProfile(by)

        this.responses_messaging.send({
            fromProfile, by, action: 'accept', byProfile
        })
        const friendship = await this.friendships.approveRequest(by, from)
        this.notification_dispatcher.dispatchImmediateNotification('friend_accepted', [from])

        return friendship

    }

    async rejectFriendRequest(by: number, userId: number) {

        const fromProfile = await this.profiles.getProfile(userId)
        const byProfile = await this.profiles.getProfile(by)

        this.responses_messaging.send({
            fromProfile, by, action: 'reject', byProfile
        })
        const rejected = await this.friendships.rejectRequest(userId, by)
        return rejected

    }

    private async checkProfileUserListAccess(userId: number, byUserId: number){

        if(userId == byUserId) return true;

        const pref = await this.settings.getSetting(userId, 'showFriends')
        if(!pref) return true

        switch(pref.value) {

            case 'always': return true;
            case 'never': return false;
            case 'friends':
                return await this.friendships.isFriendOf(userId, byUserId)

        }

    }

    async getFriendsList(userId: number, page: number, items: number, asUser: number = 0) {

        if(asUser) {
            const hasPermission = await this.checkProfileUserListAccess(userId, asUser)
            if(!hasPermission) throw new AccessDeniedError(
                'User #'+userId+' has disabled displaying their friends list to #'+asUser
            )
        }

        //TODO: cache
        const friendships = await this.friendships.getFriendshipsList(userId, page, items, asUser),
            list = (
                await this.profiles.getExtendedProfiles(
                    await this.profiles.getProfilesByIds(
                        friendships.map(f => f.userId == userId ? f.with : f.userId)
                    )
                )
            )
            .map(extended_profile => ({ extended_profile }))

        return list

    }

    async getTotalFriends(userId: number, asUser: number){

        return await this.friendships.getTotalFriends(userId, asUser)

    }

    async removeFriendship(userId: number, withUserId: number){

        await this.friendships.deleteFromFriends(userId, withUserId)

        const [profile1, profile2] = await Promise.all([
            this.profiles.getProfile(userId),
            this.profiles.getProfile(withUserId)
        ])

        this.responses_messaging.send({
            fromProfile: profile1, by: profile2.userId, action: 'remove', byProfile: profile2
        })
        this.responses_messaging.send({
            fromProfile: profile2, by: profile1.userId, action: 'remove', byProfile: profile1
        })

    }

}