import { Module } from "@nestjs/common";
import { AppMetricsCollector } from "../../providers/MetricsCollector.provider";
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";

@Module({
    providers: [
        ServiceConfigurationProvider,
        AppMetricsCollector,
        ServiceNotificationsProvider
    ]
})
export class MetricsServiceModule {}