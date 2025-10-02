import { NestFactory } from "@nestjs/core"
import { WebSocketService } from "../apps/WebSocketServer.module"
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider"
import { getReplicaName } from "../../modules/helpers/Replication.helpers"
import {SentryExceptionFilter} from "../../controllers/filters/sentry-exception.filter";

const REPLICA_NAME = getReplicaName()

export const startWebSocketServer = async () => {

    const app = await NestFactory.create(WebSocketService)
    app.useGlobalFilters(new SentryExceptionFilter(process.env.SENTRY_DSN_WEBSOCKET_SERVER as string));
    app.enableShutdownHooks()

    await app.init()

    const notifier = app.get(ServiceNotificationsProvider)
    notifier.notify('startup', { message: `WS server "${REPLICA_NAME}" (re)started!` })

}