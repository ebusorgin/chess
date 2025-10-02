import { NestFactory } from "@nestjs/core"
import { MetricsServiceModule } from "../apps/Metrics.module"
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider"
import {SentryExceptionFilter} from "../../controllers/filters/sentry-exception.filter";


export const startMetricsCollector = async() => {

    const app = await NestFactory.create(MetricsServiceModule)
    app.useGlobalFilters(new SentryExceptionFilter(process.env.SENTRY_DSN_METRICS_COLLECTOR as string));
    app.enableShutdownHooks()

    await app.init()

    const notifier = app.get(ServiceNotificationsProvider)
    notifier.notify('startup', { message: `Metrics collection service (re)started!` })

}