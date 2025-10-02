import { NestFactory } from "@nestjs/core"
import { ActivityTrackerModule } from "../apps/ActivityTracker.module"
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider"
import {SentryExceptionFilter} from "../../controllers/filters/sentry-exception.filter";


export const startActivityTrackingService = async() => {

    const app = await NestFactory.create(ActivityTrackerModule)
    app.useGlobalFilters(new SentryExceptionFilter(process.env.SENTRY_DSN_ACTIVITY_TRACKING_SERVICE as string));
    app.enableShutdownHooks()
    
    await app.init()

    const notifier = app.get(ServiceNotificationsProvider)
    notifier.notify('startup', { message: `Online activity tracking service (re)started!` })

}