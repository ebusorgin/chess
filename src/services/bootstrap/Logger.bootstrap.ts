import {NestFactory} from "@nestjs/core";
import {SentryExceptionFilter} from "../../controllers/filters/sentry-exception.filter";
import {LoggerModule} from "../apps/Logger.module";


export const startLoggerServer = async () => {
    const app = await NestFactory.create(LoggerModule)
    app.enableCors({
        origin: '*',
        methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
        allowedHeaders: 'Content-Type, Authorization',
    });

    app.useGlobalFilters(new SentryExceptionFilter(process.env.SENTRY_DSN_LOGGER_SERVER as string));
    app.enableShutdownHooks()
    await app.listen(process.env.SENTRY_DSN_LOGGER_SERVER_PORT || 9294)



};
