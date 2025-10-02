import { NestFactory } from "@nestjs/core"
import { AchievementsTrackerModule } from "../apps/AchievementsTracker.module"
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider"
import {SentryExceptionFilter} from "../../controllers/filters/sentry-exception.filter";


export const startAchievementsTracker = async() => {

    const app = await NestFactory.create(AchievementsTrackerModule)
    app.useGlobalFilters(new SentryExceptionFilter(process.env.SENTRY_DSN_ACHIEVEMENTS_TRACKER as string));
    app.enableShutdownHooks()

    await app.init()

    const notifier = app.get(ServiceNotificationsProvider)
    notifier.notify('startup', { message: `Achievements progress tracking service (re)started!` })

}