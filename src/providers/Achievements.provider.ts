import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ServiceMessaging } from "../modules/events/mq/ServiceMessaging.module";
import { AchievementsFactory } from "./factory/Achievements.factory";
import { AchievementProgressMessage, IAchievementProgressEntryWithCaptions } from "../types/model/Achievements.model";
import { ProfileSettingsFactory } from "./factory/ProfileSettings.factory";
import { FriendshipsFactory } from "./factory/Friendships.factory";
import { AccessDeniedError } from "../types/errors/Access.errors";
import { AppNotificationsMessaging } from "./events/AppNotifications.events";
import { IAchievementNotification } from "../types/model/notifications/AchievementNotification.model";

export class AchievementsProgressDispatcher {

    private mq: ServiceMessaging

    constructor(){
        this.mq = new ServiceMessaging()
    }

    async dispatchProgress(data: AchievementProgressMessage) {
        this.mq.sendMessage('achievements', data, { default_dlq: 'achievements_dlq' })
    }

}

@Injectable()
export class AchievementsProgressTrackingProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private mq: ServiceMessaging
    private mq_unsub?: () => Promise<unknown>
    private factory: AchievementsFactory

    constructor(){
        this.mq = new ServiceMessaging()
        this.factory = new AchievementsFactory()
    }

    async onApplicationBootstrap() {
        await this.factory.init()
        this.mq_unsub = await this.mq.subscribeToQueue('achievements', this.onAchievementProgressMessage.bind(this), 'achievements_dlq')
    }

    async onApplicationShutdown(signal?: string) {
        if(this.mq_unsub) await this.mq_unsub()
        await this.factory.destroy()
    }

    private async onAchievementProgressMessage(msg: AchievementProgressMessage) {

        const results = await this.factory.updateAchievementProgress(msg)
        for(let r of results) {

            const { unlocked, achievement_id } = r
            if(unlocked) {
                const { userId } = msg
                await this.mq.sendMessage('achievement_unlock', { userId, achievement_id }, { default_dlq: 'achievement_unlock_dlq' })
            }
        
        }
        
    }

}

@Injectable()
export class AchievementsInfoProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private factory: AchievementsFactory
    private settings: ProfileSettingsFactory
    private friends: FriendshipsFactory
    private notification_msg: AppNotificationsMessaging
    private award_unlock_mq: ServiceMessaging
    private award_unlock_unsub?: () => Promise<unknown>

    constructor(){
        this.factory = new AchievementsFactory()
        this.settings = new ProfileSettingsFactory()
        this.friends = new FriendshipsFactory()
        this.notification_msg = new AppNotificationsMessaging()
        this.award_unlock_mq = new ServiceMessaging()
    }

    async onApplicationBootstrap() {
        await this.settings.init()
        await this.factory.init()
        await this.friends.init()
        this.award_unlock_unsub = await this.award_unlock_mq
            .subscribeToQueue('achievement_unlock', this.onAchievementUnlockMessage.bind(this), 'achievement_unlock_dlq')
    }

    async onApplicationShutdown(signal?: string) {
        if(this.award_unlock_unsub) await this.award_unlock_unsub()
        await this.friends.destroy()
        await this.factory.destroy()
        await this.settings.destroy()
    }

    getConfig() {
        return this.factory.getConfig()
    }

    private async onAchievementUnlockMessage(msg: { userId: number, achievement_id: number }){
        const entry = this.factory.getConfig().find(e => e.id == +msg.achievement_id),
            data: IAchievementNotification = {
                id: +msg.achievement_id,
                default_name: (entry || { default_name: ''}).default_name,
                default_caption: (entry || { default_caption: ''}).default_caption
            }
        this.notification_msg.send({
            userId: msg.userId,
            action: 'create',
            iat: Date.now(),
            subject_id: msg.achievement_id,
            type: 'achievement',
            data
        })
    }

    private async checkListingAccess(userId: number, asUser: number) {

        if(userId == asUser) return true;

        const setting = await this.settings.getSetting(userId, 'showAwards')

        if(!setting) return true;
        if(setting.value == 'always') return true;

        switch(setting.value){

            case 'never':
                return false;
            case 'friends':
                const isFriend = await this.friends.isFriendOf(userId, asUser)
                return isFriend;
            default:
                return true;

        }


    }

    async listAchievements(userId: number, asUser: number): Promise<Omit<IAchievementProgressEntryWithCaptions, 'userId'>[]>{

        const hasAccess = await this.checkListingAccess(userId, asUser)

        if(!hasAccess) throw new AccessDeniedError(
            'User #'+userId+' has disabled access to their achievements info'
        )

        const list = await this.factory.getAchievements(userId)

        return list.map(item => {
            const conf = this.getConfig().find(e => e.id == item.achievement_id)
            if(!conf) throw new Error('Achievement #'+item.achievement_id+' not found in configuration')
            const { default_name, default_caption } = conf
            const out : Omit<IAchievementProgressEntryWithCaptions, 'userId'> = {
                achievement_id: item.achievement_id,
                value: item.value, unlocked: item.unlocked,
                goal: item.goal, updatedAt: item.updatedAt,
                default_name, default_caption
            }
            return out
        })

        
    }

}