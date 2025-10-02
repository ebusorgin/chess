import { Module } from "@nestjs/common";
import { AppNotificationScheduler, RecurringNotificationScheduler } from "../../providers/NotificationScheduler.provider";
import { FirebaseFCMProvider } from "../../providers/vendor/FirebseFCM.provider";
import { PushMessagingProvider } from "../../providers/vendor/abstract/PushMessaging.provider";
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";


@Module({
    providers: [
        ServiceConfigurationProvider,
        ServiceNotificationsProvider,
        {
            provide: PushMessagingProvider,
            useClass: FirebaseFCMProvider
        },
        AppNotificationScheduler,
        RecurringNotificationScheduler,
    ]
})
export class NotificationSchedulerModule {}