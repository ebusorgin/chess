import { Subject } from "rxjs";
import { EventMessagingInterface } from "./Common";

export interface ServiceNotification<DataType extends Object = {[key: string]: any}> {

    type: string
    internal: boolean
    data: DataType

}

const NotificationEvents = new Subject<ServiceNotification>

export class ServiceNotificationMessaging<DataType extends Object = {[key: string]: any}>
implements EventMessagingInterface<ServiceNotification<DataType>> {

    subscribe(listener: (message: ServiceNotification<DataType>) => Promise<void>): ({ unsubscribe: () => void; }) {
        return (NotificationEvents as unknown as Subject<ServiceNotification<DataType>>)
            .subscribe(listener)
    }

    send(message: ServiceNotification): this {
        NotificationEvents.next(message)
        return this
    }

}

