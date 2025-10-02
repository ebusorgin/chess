import { GameEvent } from "../events/GameEvent.types"


export type AppNotificationDefaultType = {[key: string]: any}

export interface IAppNotification<NotificationDataType = AppNotificationDefaultType> {

    id?: number
    subject_id: number
    iat: number
    type: string
    data: NotificationDataType

}

export type AppNotificationEvent<NotificationDataType = AppNotificationDefaultType> = 
GameEvent<'notification', IAppNotification<NotificationDataType>>