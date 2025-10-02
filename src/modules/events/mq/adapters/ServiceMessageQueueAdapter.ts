
type ConsumerCancelHandler = () => Promise<unknown>

export type DefaultServiceMessageType = {[key: string]: any}

export interface ServiceMessageQueueAdapter<CredentialsType extends {} = {}> {

    setupCredentials(credentials: CredentialsType): this

    connection(): Promise<void>

    dispose(): Promise<void>

    sendMessage<RequestType extends DefaultServiceMessageType>(
        request_queue_name: string,
        request: RequestType,
        options: {
            default_dlq: string
        }
    ): Promise<void>

    sendDeadLetter<
        LetterType extends DefaultServiceMessageType
    >(
        dead_letter_queue_name: string,
        input: LetterType,
        error: Error,
        ttl?: number
    ): Promise<void>

    subscribeToQueue<ResponseType extends DefaultServiceMessageType>(
        response_queue_name: string,
        callback: (response: ResponseType) => Promise<void>,
        dead_letter_queue: string,
        prefetchCount: number
    ): Promise<ConsumerCancelHandler>

    subscribeToExchange<ResponseType extends DefaultServiceMessageType>(
        origin_queue_name: string,
        exchange_queue_name: string,
        callback: (response: ResponseType) => Promise<void>,
        dead_letter_queue: string
    )

    subscribeToDLQ<DeadLetterType extends DefaultServiceMessageType>(
        dlq_name: string,
        callback: (dead_letter: DeadLetterType, error: Error) => Promise<void>
    ): Promise<ConsumerCancelHandler>

}