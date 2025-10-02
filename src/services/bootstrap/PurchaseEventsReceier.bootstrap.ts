import { NestFactory } from "@nestjs/core"
import { PurchaseEventsReceiverModule } from "../apps/PurchaseEventsReceiver.module"
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider"
import {SentryExceptionFilter} from "../../controllers/filters/sentry-exception.filter";


export const startPurchaseWebhookReceiver = async() => {

    const app = await NestFactory.create(PurchaseEventsReceiverModule)
    app.useGlobalFilters(new SentryExceptionFilter(process.env.SENTRY_DSN_PURCHASE_WEBHOOK_RECEIVER as string));
    app.enableShutdownHooks()
    await app.listen(process.env.PURCHASE_BROKER_WEBHOOK_RECV_PORT || 9243)

    const notifier = app.get(ServiceNotificationsProvider)
    notifier.notify('startup', { message: `In-app purchases webhook receiver (re)started!` })

}