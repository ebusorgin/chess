import { NestFactory } from "@nestjs/core"
import { NotificationSchedulerModule } from "../apps/NotificationScheduler.module"
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider"


export const startAppNotificationScheduler = async() => {

    const app = await NestFactory.create(NotificationSchedulerModule)
    app.enableShutdownHooks()

    await app.init()

    const notifier = app.get(ServiceNotificationsProvider)
    notifier.notify('startup', { message: `Notification Scheduler service (re)started!` })

}