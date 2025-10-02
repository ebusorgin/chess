import { In, LessThan, MoreThan, Not } from "typeorm";
import { DbAppNotification } from "../../model/db/AppNotification.dbmodel";
import { AppNotificationDefaultType, IAppNotification } from "../../types/model/AppNotification.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { APP_NOTIFICATIONS_MAX_PER_USER, APP_NOTIFICATIONS_PRESERVED_TYPES, APP_NOTIFICATIONS_STORE_TTL } from "../../constants/AppNotifications.constants";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";

export class AppNotificationsFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbAppNotification])
    }

    async storeNotification<NotificationDataType = AppNotificationDefaultType>(
        userId: number,
        notification: IAppNotification<NotificationDataType>
    ) {

        const entry = new DbAppNotification()
        entry.type = notification.type
        entry.data = JSON.stringify(notification.data)
        entry.iat = notification.iat
        entry.userId = userId
        entry.subject_id = notification.subject_id
        return await this.db.save(DbAppNotification, entry)
    }

    tranformToAppNotification<NotificationDataType = AppNotificationDefaultType>(
        internal: DbAppNotification
    ) {

        const n : IAppNotification<NotificationDataType> = {
            id: internal.id, iat: internal.iat, type: internal.type,
            subject_id: internal.subject_id,
            data: JSON.parse(internal.data)
        }

        return n

    }

    async clearOutdatedNotificationsByTime(userId: number){

        return await this.db.delete(DbAppNotification, {
            userId, iat: LessThan(Date.now() - APP_NOTIFICATIONS_STORE_TTL),
            type: Not(In(APP_NOTIFICATIONS_PRESERVED_TYPES))
        })

    }

    async clearOutdatedNotificationsByLimit(userId: number, beforeId: number) {

        return await this.db.delete(DbAppNotification, {
            userId, id: LessThan(beforeId),
            type: Not(In(APP_NOTIFICATIONS_PRESERVED_TYPES))
        })

    }

    async countNewNotifications(userId: number, afterId: number){

        return await this.db.count(DbAppNotification, { where: { userId, id: MoreThan(afterId) }})

    }

    async getNotifications(userId: number, type?: string){

        await this.clearOutdatedNotificationsByTime(userId)

        const entries = await this.db.getMany(DbAppNotification, {
                where: { userId, type },
                order: { id: 'DESC' },
                take: APP_NOTIFICATIONS_MAX_PER_USER,
            }),
            oldest = entries[entries.length - 1]

        if(oldest) await this.clearOutdatedNotificationsByLimit(userId, oldest.id)

        return entries

    }

    async updateNotifications<NotificationDataType = AppNotificationDefaultType>(
        userId: number,
        type: string,
        subject_id: number,
        data: NotificationDataType
    ){

        if(!subject_id) throw new InvalidParameterError(
            'Cannot update notification data without subject identifier'
        )

        const entries = await this.db.getMany(DbAppNotification, {
            where: { userId, subject_id, type }
        })

        if(!entries.length) return []

        await Promise.all(
            entries.map(async entry => {
                entry.data = JSON.stringify(data)
                await this.db.save(DbAppNotification, entry)
            })
        )
        
        return entries

    }

}