import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { CacheClient } from "../modules/CacheClient.module";
import { ServiceNotification, ServiceNotificationMessaging } from "./events/Notifications.events";
import { getReplicaName } from "../modules/helpers/Replication.helpers";
import * as Sentry from '@sentry/node';
const NOTIFICATIONS_TOPIC_NAME = 'xch:service_notifications',
    REPLICA_NAME = getReplicaName()

@Injectable()
export class ServiceNotificationsProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private cache: CacheClient
    private messages: ServiceNotificationMessaging
    private msg_unsub?: () => void

    constructor(){
        this.cache = new CacheClient()
        this.messages = new ServiceNotificationMessaging()
        this.initErrorReportingNotifications()
    }

    async onApplicationBootstrap() {
        const sub = this.messages.subscribe(
            async (msg) => this.handleInternalNotification(msg)
        )
        this.msg_unsub = () => sub.unsubscribe()
    }

    async onApplicationShutdown(signal?: string) {
        if(this.msg_unsub) {
            this.msg_unsub()
            this.msg_unsub = undefined
        }
    }

    private initErrorReportingNotifications(){

        if(REPLICA_NAME != 'test') {
            process.on('unhandledRejection', (reason, promise) => {

                if(!reason) reason = new Error('Unknown error data')
                if(!(reason instanceof Error)) reason = new Error(reason!.toString())

                const error = reason as Error

                console.error(error)
                Sentry.captureException(error)
                this.notify('error', {
                    reason: error.stack ?
                        // limit error stack traces to avoid overwhelming with e.g. max call stack exceeded errors stacks
                        error.stack.slice(0, 1024)
                        : error.message,
                    source: REPLICA_NAME
                })

            })
            process.on('uncaughtException', (error) => {
                console.error(error)
                Sentry.captureException(error)
                this.notify('error', {
                    reason: error.stack ?
                        error.stack.slice(0, 1024)
                        : error.message,
                    source: REPLICA_NAME
                })

            });
            //TODO: if need?

            // process.on('SIGINT', () => {
            //     console.log('Получен SIGINT (Ctrl + C)');
            //     process.exit(0);
            // });
            //
            // process.on('SIGTERM', () => {
            //     console.log('Получен SIGTERM (kill)');
            //     process.exit(0);
            // });
            // process.on('exit', (code) => {
            //     console.log(`Процесс завершился с кодом: ${code}`);
            // });
        }


    }

    notify<NotificationDataType extends Object = {[key: string]: any}>(
        type: string, data: NotificationDataType
    ){

        this.messages.send({
            type, internal: true, data
        })
        
    }

    private handleInternalNotification(message: ServiceNotification) {

        if(message.internal) this.publishInternalNotification(message)

    }

    private async publishInternalNotification(message: ServiceNotification) {

        const { type, data } = message

        await this.cache.publish(NOTIFICATIONS_TOPIC_NAME, { type, data })

    }

    async subscribeToExternalNotifications<DataType extends Object = {[key: string]: any}>(
        type: string, callback: (message: ServiceNotification<DataType>) => void
    ) : Promise<() => void> {

        return (
            await this.cache.subscribe<ServiceNotification<DataType>>(
                NOTIFICATIONS_TOPIC_NAME,
                (message: ServiceNotification<DataType>) => {

                    if(message.type == type) callback({...message, internal: false})

                }
            )
        ).cancel

    }

}