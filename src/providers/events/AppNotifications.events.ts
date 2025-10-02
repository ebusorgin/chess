import { Subject } from "rxjs";
import { AppNotificationDefaultType, IAppNotification } from "../../types/model/AppNotification.model";
import { EventMessagingInterface } from "./Common";


export interface AppNotificationInternalMessage<NotificationType = AppNotificationDefaultType>
extends IAppNotification<NotificationType> {

    action: 'create' | 'update',
    userId: number

}

const AppNotifications = new Subject<AppNotificationInternalMessage>()

export class AppNotificationsMessaging
implements EventMessagingInterface<AppNotificationInternalMessage> {

    subscribe(listener: (message: AppNotificationInternalMessage) => Promise<void>): ({ unsubscribe: () => void; }) {
        return AppNotifications.subscribe(listener)
    }

    send(message: AppNotificationInternalMessage): this {
        AppNotifications.next(message)
        return this
    }

}