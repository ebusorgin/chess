import { IScheduledNotification } from "../ScheduledNotification.model"


export interface IPushNotificationImmediateMessageHandler {

    handler: string
    content: any //TODO: strict types
    
}