import { Module } from "@nestjs/common";
import { WebSocketMessageBrokerProvider } from "../../providers/WebSocketService.provider";
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";

@Module({
    providers: [
        ServiceConfigurationProvider,
        WebSocketMessageBrokerProvider,
        ServiceNotificationsProvider,
    ]
})
export class WebSocketService {}