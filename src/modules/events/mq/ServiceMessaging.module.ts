import { RMQServiceMessagingAdapter } from "./adapters/RabbitMQ.adapter";
import { DefaultServiceMessageType, ServiceMessageQueueAdapter } from "./adapters/ServiceMessageQueueAdapter";
import { StubServiceMessagingAdapter } from "./adapters/StubMessageQueueAdapter";


export class ServiceMessaging implements ServiceMessageQueueAdapter<any>{

    private adapter: ServiceMessageQueueAdapter<any>

    constructor(){
        this.adapter = process.env.NODE_ENV == 'test'
        ? new StubServiceMessagingAdapter()
        : new RMQServiceMessagingAdapter().setupCredentials({
            hostname: process.env.MQ_HOST!,
            username: process.env.MQ_USER!,
            password: process.env.MQ_PASS!,
            port: parseInt(process.env.MQ_PORT! || '5672'),
            protocol: +process.env.MQ_USE_SSL! ? 'amqps' : 'amqp',
        })
    }

    setupCredentials(credentials: any): this {
        this.adapter.setupCredentials(credentials)
        return this
    }

    async connection(): Promise<void> {
        return await this.adapter.connection()
    }

    async sendMessage<RequestType extends DefaultServiceMessageType>(
        request_queue_name: string,
        request: RequestType,
        options: { default_dlq: string; }
    ): Promise<void> {
        return await this.adapter.sendMessage(request_queue_name, request, options)
    }

    async sendDeadLetter<LetterType extends DefaultServiceMessageType>(
        dead_letter_queue_name: string,
        input: LetterType,
        error: Error,
        ttl?: number
    ): Promise<void> {
        return await this.adapter.sendDeadLetter(dead_letter_queue_name, input, error, ttl)
    }

    async dispose(): Promise<void> {
        return await this.adapter.dispose()
    }

    async subscribeToQueue<ResponseType extends DefaultServiceMessageType>(
        response_queue_name: string,
        callback: (response: ResponseType) => Promise<void>,
        dead_letter_queue: string,
        prefetchCount: number = 0
    ): Promise<() => Promise<unknown>> {
        return await this.adapter.subscribeToQueue(response_queue_name, callback, dead_letter_queue, prefetchCount)
    }

    async subscribeToExchange<ResponseType extends DefaultServiceMessageType>(
        origin_queue_name: string,
        exchange_queue_name: string,
        callback: (response: ResponseType) => Promise<void>,
        dead_letter_queue: string
    ) {
        return await this.adapter.subscribeToExchange(origin_queue_name, exchange_queue_name, callback, dead_letter_queue)
    }

    async subscribeToDLQ<DeadLetterType extends DefaultServiceMessageType>(
        dlq_name: string,
        callback: (dead_letter: DeadLetterType, error: Error) => Promise<void>
    ): Promise<() => Promise<unknown>> {
        return await this.adapter.subscribeToDLQ(dlq_name, callback)    
    }

}