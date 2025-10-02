import { NestFactory } from "@nestjs/core"
import { MatchmakingQueueCoordinatorService } from "../apps/MatchmakingQueueCoordinator.module"
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider"
import {SentryExceptionFilter} from "../../controllers/filters/sentry-exception.filter";


export const startMMQueueCoordinator = async() => {

    const app = await NestFactory.create(MatchmakingQueueCoordinatorService)
    app.useGlobalFilters(new SentryExceptionFilter(process.env.SENTRY_DSN_MM_QUEUE_COORDINATOR as string));
    app.enableShutdownHooks()

    await app.init()

    const notifier = app.get(ServiceNotificationsProvider)
    notifier.notify('startup', { message: `Matchmaking Queue Coordinator service (re)started!` })
    

}