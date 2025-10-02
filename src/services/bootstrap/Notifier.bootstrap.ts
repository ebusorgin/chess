import { NestFactory } from "@nestjs/core"
import { NotifierServiceModule } from "../apps/Notifier.module"
import {SentryExceptionFilter} from "../../controllers/filters/sentry-exception.filter";


export const startNotifierService = async() => {

    const app = await NestFactory.create(NotifierServiceModule)
    app.useGlobalFilters(new SentryExceptionFilter(process.env.SENTRY_DSN_NOTIFIER_SERVICE as string));
    app.enableShutdownHooks()
    await app.init()

}