import { Module } from "@nestjs/common";
import { OnlineActivityTrackingProvider } from "../../providers/OnlineActivityTracking.provider";
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";


@Module({
    providers: [
        ServiceConfigurationProvider,
        OnlineActivityTrackingProvider,
        ServiceNotificationsProvider,
    ]
})
export class ActivityTrackerModule {}