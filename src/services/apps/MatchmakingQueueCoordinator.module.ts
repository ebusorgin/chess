import { Module } from "@nestjs/common";
import { MatchmakingQueueCoordinator } from "../../providers/Matchmaking.provider";
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";


@Module({
    providers: [
        ServiceConfigurationProvider,
        MatchmakingQueueCoordinator,
        ServiceNotificationsProvider
    ]
})
export class MatchmakingQueueCoordinatorService {}