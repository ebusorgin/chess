import { CallHandler, ExecutionContext, HttpStatus, Injectable, NestInterceptor, SetMetadata } from "@nestjs/common";
import { Observable, tap } from "rxjs";
import { ServiceNotificationsProvider } from "../ServiceNotifications.provider";
import { Reflector } from "@nestjs/core";
import { Response, Request } from "express";

@Injectable()
export class ResponseStatusNotifier
implements NestInterceptor {

    constructor(
        private reflector: Reflector,
        private notifier: ServiceNotificationsProvider
    ){}

    private defaultCodes : HttpStatus[] = [
        HttpStatus.INTERNAL_SERVER_ERROR,
    ]

    private produceNotification(request: Request, response: Response, body: string){

        return `HTTP response caught at ${
            new Date().toUTCString()
        } (timestamp \`${
            Date.now()
        }\`)\n\n${
            request.method.toUpperCase()
        } \`${
            request.path
        }\`\nHeaders:\n\n${
            Object.keys(request.headers)
                .map(header => `${header}: \`${request.headers[header]}\``)
                .join('\n')
        }\n\n\`${
            JSON.stringify(
                request.method.toUpperCase() == 'GET'
                ? request.query || {}
                : request.body || {}
            )
        }\`\n\nResponse code: ${
            response.statusCode
        }\nResponse body:\n\n\`${body}\``

    }

    private bodyCollectorResponsePatch(response: Response) {

        let responseBody: string = ''

        const sendOrig = response.send
        response.send = (body: any) => {

            responseBody += (typeof(body) == 'object' ? JSON.stringify(body) : body)
            sendOrig.call(response, body)
            return response

        }

        return () => {
            response.send = sendOrig
            return responseBody
        }

    }

    intercept(context: ExecutionContext, next: CallHandler<any>): Observable<any> {
        
        const metadata = this.reflector.get<{ codes: number[] }>(
            'notify_rescodes', context.getHandler()
        ) || { codes: this.defaultCodes }

        if(!metadata.codes.length) return next.handle()

        const response : Response = context.switchToHttp().getResponse(),
            request : Request = context.switchToHttp().getRequest()

        const collectBody = this.bodyCollectorResponsePatch(response)

        return next.handle().pipe(
            tap(() => {
                if(metadata.codes.indexOf(+response.statusCode) != -1) {
                    this.notifier.notify('response_error', {
                        text: this.produceNotification(request, response, collectBody())
                    })
                }
            })
        )

    }

}


export const NotifyWhenResponseStatus = (codes: HttpStatus[]) : MethodDecorator =>
<T>(target: Object, propertyKey: string | symbol, descriptor: TypedPropertyDescriptor<T>) => {

    SetMetadata('notify_rescodes', { codes })(target, propertyKey, descriptor)

}