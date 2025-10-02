import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ProfilesFactory } from "./factory/Profiles.factory";
import { IExtendedProfile, IProfile, IProfileSetting, SupportedProfileSettingsMap } from "../types/model/Profile.model";
import { CacheClient } from "../modules/CacheClient.module";
import { UsersFactory } from "./factory/Users.factory";
import { ProfileSettingsFactory } from "./factory/ProfileSettings.factory";
import { UserNotFoundError } from "../types/errors/Users.errors";
import { RatingsFactory } from "./factory/Ratings.factory";
import { IProfileFriendshipStatus } from "../types/model/Friendships.model";
import { FriendshipsFactory } from "./factory/Friendships.factory";
import { InAppPurchasesFactory } from "./factory/InAppPurchases.factory";
import { ExternalUserAuthFactory } from "./factory/ExternalAuth.factory";
import { ServiceMessaging } from "../modules/events/mq/ServiceMessaging.module";
import { IUserActivityData } from "../types/events/service/ActivityUpdates.events";
import { DLM } from "../modules/DistributedLock.module";
import { RecurringNotificationsFactory } from "./factory/RecurringNotifications.factory";

const PROFILE_DATA_CACHE_TTL = 3600; // 1 hour

@Injectable()
export class ProfileDataProvider implements OnApplicationBootstrap, OnApplicationShutdown {

    private profiles: ProfilesFactory;
    private ratings: RatingsFactory;
    private settings: ProfileSettingsFactory;
    private users: UsersFactory;
    private extauth: ExternalUserAuthFactory;
    private friends: FriendshipsFactory
    private purchases: InAppPurchasesFactory
    private recurring: RecurringNotificationsFactory
    private cache: CacheClient;
    private mq: ServiceMessaging

    constructor(){
        this.profiles = new ProfilesFactory()
        this.ratings = new RatingsFactory()
        this.settings = new ProfileSettingsFactory()
        this.users = new UsersFactory()
        this.extauth = new ExternalUserAuthFactory()
        this.friends = new FriendshipsFactory()
        this.purchases = new InAppPurchasesFactory()
        this.recurring = new RecurringNotificationsFactory()
        this.cache = new CacheClient()
        this.mq = new ServiceMessaging()
    }

    async onApplicationBootstrap() {
        await Promise.all([
            this.users.init(),
            this.extauth.init(),
            this.friends.init(),
            this.profiles.init(),
            this.ratings.init(),
            this.purchases.init(),
            this.recurring.init(),
            this.settings.init()
        ])
    }

    async onApplicationShutdown(signal?: string) {
        await Promise.all([
            this.users.destroy(),
            this.extauth.destroy(),
            this.friends.destroy(),
            this.profiles.destroy(),
            this.ratings.destroy(),
            this.purchases.destroy(),
            this.recurring.destroy(),
            this.settings.destroy()
        ])
    }

    async getUserActivityData(userId: number){

        const user = await this.users.getUser(userId)
        if(!user) throw new UserNotFoundError('User #'+userId+' not found')

        const { isOnline, createdAt, lastOnline } = user

        return { isOnline, createdAt, lastOnline }

    }

    async getProfile(userId: number): Promise<IProfile> {

        const cached = await this.cache.get<IProfile & { hasSubscription: boolean }>('profile:'+userId)

        if(cached) return cached

        const user = await this.users.getUser(userId)

        if(!user) throw new UserNotFoundError('User not found')

        const profile = (await this.profiles.getUserProfile(userId))
            
        if(profile.hidden && !!+process.env.OVERRIDE_DELETED_PROFILE_NAME!) {
            profile.displayName = 'DELETED'
            profile.avatar = ''
        }
        await this.cache.set('profile:'+userId, profile, PROFILE_DATA_CACHE_TTL)

        return profile

    }

    async hasSubscription(userId: number) {
        return !!(await this.purchases.hasActiveSubscriptions(userId.toString()))
    }

    async getProfilesByIds(userIds: number[], withHidden = false): Promise<IProfile[]> {

        return await this.profiles.getProfiles(userIds, withHidden)

    }

    async getExtendedProfiles(profiles: IProfile[], enforceOnlineNow: boolean = false): Promise<IExtendedProfile[]> {

        const userIds = profiles.map(p => p.userId),
            ratings = await this.ratings.getUsersTotalRatings(userIds),
            activities = await this.users.getUsersOnline(userIds),
            subscriptions = await this.purchases.getUsersActiveSubscriptions(userIds.map(u => u.toString()))

        return profiles.map(profile => {

            const activity : IUserActivityData =
                activities.find(a => a.userId == profile.userId) || { lastOnline: 0, now: false, createdAt: 0, userId: profile.userId },
                rating = (ratings.find(r => r.userId == profile.userId) || { rating: 0 }).rating,
                { hasSubscription } = (
                    subscriptions.find(s => s.app_user_id == profile.userId.toString()) || {
                        hasSubscription: false
                    }
                )

            const extended: IExtendedProfile = {
                profile,
                rating,
                activity: enforceOnlineNow ? { ...activity, now: true } : activity,
                hasSubscription,
                createdAt: activity.createdAt
            }

            return extended

        })

    }

    async getProfileRating(userId: number) {
        return await this.ratings.getTotalRating(userId)
    }

    async getFriendshipsWithProfiles(userIds: number[], friendUserId: number): Promise<{[userId: number]: IProfileFriendshipStatus}> {

        const friends = await this.friends.getFriendshipsWith(userIds, friendUserId)

        return friends

    }

    async hydrateProfilesWithFriendshipStatus<ProfileStructType extends IProfile>(profiles: ProfileStructType[], friendUserId: number)
    : Promise<(ProfileStructType & { friendship: IProfileFriendshipStatus })[]> {

        const friends = await this.friends.getFriendshipsWith(profiles.map(p => p.userId), friendUserId)

        return profiles.map(profile => {

            let friendship : IProfileFriendshipStatus = friends[profile.userId]
            if(!friendship) friendship = { isFriend: false, requested: 'none' }
            return {...profile, friendship}

        })

    }

    //TODO: cover with tests
    async hydrateProfilesWithSubscriptionStatus<ProfileStructType extends IProfile>(profiles: ProfileStructType[])
    : Promise<(ProfileStructType & { hasSubscription: boolean })[]> {

        const withSubs = await this.purchases.getUsersActiveSubscriptions(profiles.map(p => p.userId.toString()))

        return profiles.map(profile => {
            const subData = withSubs.find(wsub => wsub.app_user_id == profile.userId.toString())
            return {...profile, hasSubscription: subData ? subData.hasSubscription : false }
        })

    }

    async editProfile(userId: number, profile: Partial<IProfile>) {

        const result = await this.profiles.editProfile(userId, profile)
        await this.cache.set('profile:'+userId, result, PROFILE_DATA_CACHE_TTL)
        return result

    }

    async editProfileSettings(userId: number, settings: Omit<IProfileSetting, 'userId'>[]) {

        const lock = await DLM.acquire(['psettings:'+userId])

        try {

            const result = await this.settings.upsertSettings(userId, settings)
            await this.cache.del('psettings:'+userId)

            const tz = settings.find(s => s.name == 'timezone')
            if(tz) {
                await this.recurring.synchronizeUserRecurringHandlers(userId, tz)
            }

            return result

        } finally {
            
            await DLM.release(lock)
        
        }
        
        
    }

    private async getCachedProfileSettings(userId: number) {

        return await this.cache.get<Omit<IProfileSetting, "userId">[]>('psettings:'+userId)

    }

    async getProfileSettings(userId: number): Promise<Omit<IProfileSetting, "userId">[]> {

        let cached = await this.getCachedProfileSettings(userId)
        if(!cached) {
            const lock = await DLM.acquire(['psettings:'+userId])
            try {
                cached = await this.settings.getAll(userId)
                await this.cache.set('psettings:'+userId, cached, PROFILE_DATA_CACHE_TTL)
            } finally {
                await DLM.release(lock)
            }
        }
        return cached

    }

    async getProfileSetting(userId: number, name: string) {

        let cached = await this.getCachedProfileSettings(userId)

        if(!cached) {
            cached = await this.settings.getAll(userId)
            await this.cache.set('psettings:'+userId, cached, PROFILE_DATA_CACHE_TTL)
        }

        return cached.find(s => s.name == name)

    }

    async countProfilesByName(displayName: string, exceptUserId: number = 0) {

        return await this.profiles.countProfilesByName(displayName, exceptUserId)

    }

    async findProfiles(displayName: string, page: number, limit: number, exceptUserId: number = 0) {

        return await this.profiles.findProfileByName(displayName, page, limit, exceptUserId)

    }

    async deleteProfile(userId: number, withUser = false) {

        await this.profiles.deleteProfile(userId)
        if(withUser) await this.users.deleteUser(userId)

    }
    
    async hideProfile(userId: number) {

        await Promise.all([
            this.profiles.hideProfile(userId),
            this.cache.del('profile:'+userId),
            this.settings.upsertSettings(userId,
                Object.keys(SupportedProfileSettingsMap)
                    .filter(name => typeof(SupportedProfileSettingsMap[name]) == 'object')
                    .map(name => ({ name, value: 'never' }))
            ),
            this.mq.sendMessage('user_deleted', { userId }, { default_dlq: 'user_deleted_dlq' })
        ])

    }

}