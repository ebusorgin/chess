import { NestFactory } from "@nestjs/core"
import { APIServer } from "../apps/APIServer.module"
import { swaggerWrap } from "../plugins/SwaggerWrap.plugin"
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider"
import { getReplicaName } from "../../modules/helpers/Replication.helpers"
import {SentryExceptionFilter} from "../../controllers/filters/sentry-exception.filter";

const PORT_OVERRIDE = +(process.argv.find(a => a.match(/^port\=/)) || 'port=')
    .replace('port=', '')

const REPLICA_NAME = getReplicaName()

export const startAPIServer = async (withDoc = false) => {
    const app = await NestFactory.create(APIServer)
    app.useGlobalFilters(new SentryExceptionFilter(process.env.SENTRY_DSN_API_SERVER as string));
    app.enableShutdownHooks()

    if(withDoc) swaggerWrap(app, 'X-Chess backend API', '')

    await app.init()

    app.enableCors({ origin: '*' });
    await app.listen(PORT_OVERRIDE || process.env.API_SERVER_PORT!)

    const notifier = app.get(ServiceNotificationsProvider)
    notifier.notify('startup', { message: `API server "${REPLICA_NAME}" (re)started!` })

}