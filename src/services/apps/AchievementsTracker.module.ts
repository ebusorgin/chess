import { Module } from "@nestjs/common";
import { AchievementsProgressTrackingProvider } from "../../providers/Achievements.provider";
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";


@Module({
    providers: [
        ServiceConfigurationProvider,
        ServiceNotificationsProvider,
        AchievementsProgressTrackingProvider
    ]
})
export class AchievementsTrackerModule {}