import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import * as Sentry from '@sentry/node';

@Catch()
export class SentryExceptionFilter implements ExceptionFilter {
    constructor(sentryDns:string) {

        Sentry.init({
            dsn: sentryDns,
            environment: process.env.NODE_ENV,
            tracesSampleRate: 1.0, 
        });

    }

    catch(exception: any, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse();
        const request = ctx.getRequest();

        Sentry.setContext('request', {
            method: request.method,
            url: request.url,
            headers: request.headers,
            body: request.body,
        });

        const status = exception instanceof HttpException ? exception.getStatus() : 500;

        response.status(status).json({
            statusCode: status,
            message: exception.message || 'Internal server error',
        });
    }
}
