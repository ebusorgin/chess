import { Module } from "@nestjs/common";
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider";
import { TelegramNotificationsProvider } from "../../providers/vendor/TelegramNotifications.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";


@Module({
    providers: [
        ServiceConfigurationProvider,
        ServiceNotificationsProvider,
        TelegramNotificationsProvider,
    ]
})
export class NotifierServiceModule {}