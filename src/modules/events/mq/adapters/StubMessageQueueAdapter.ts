import { Subject } from "rxjs";
import { DefaultServiceMessageType, ServiceMessageQueueAdapter } from "./ServiceMessageQueueAdapter";
import { formatErrorRecursive } from "../../../helpers/ErrorFormatting.helper";


export class StubServiceMessagingAdapter implements ServiceMessageQueueAdapter {

    private static ioQueues: {[queue_name: string]: Subject<DefaultServiceMessageType>} = {}
    private static dlQueues: {[queue_name: string]: Subject<DefaultServiceMessageType>} = {}

    constructor(){}

    setupCredentials(credentials: {}) {
        return this
    }

    async connection(): Promise<void> {
        return;
    }

    async sendMessage<RequestType extends DefaultServiceMessageType>(
        request_queue_name: string,
        request: RequestType,
        options: { default_dlq: string }
    ): Promise<void> {

        await this.connection()
        
        if(!StubServiceMessagingAdapter.ioQueues[request_queue_name]) {
            StubServiceMessagingAdapter.ioQueues[request_queue_name] = new Subject()
        }

        StubServiceMessagingAdapter.ioQueues[request_queue_name].next({...request })

    }

    async sendDeadLetter<RequestType extends DefaultServiceMessageType>(
        dead_letter_queue_name: string,
        input: RequestType,
        error: Error
    ): Promise<void> {

        await this.connection()

        if(!StubServiceMessagingAdapter.dlQueues[dead_letter_queue_name])
            StubServiceMessagingAdapter.dlQueues[dead_letter_queue_name] = new Subject()

        StubServiceMessagingAdapter.dlQueues[dead_letter_queue_name].next({
            ...input,
            __error: formatErrorRecursive(error)
        })
    }

    private getErrorFromDeadLetter<LetterType extends DefaultServiceMessageType>(letter: LetterType): Error {

        if(letter.__error)
            return formatErrorRecursive(letter.__error as Error) as Error

        return new Error('Unrecognized error in dead letter: '+JSON.stringify(letter))

    }

    async subscribeToQueue<ResponseType extends DefaultServiceMessageType>(
        response_queue_name: string,
        callback: (response: ResponseType) => Promise<void>,
        dead_letter_queue: string
    ) {

        await this.connection()
        
        if(!StubServiceMessagingAdapter.ioQueues[response_queue_name]) {
            StubServiceMessagingAdapter.ioQueues[response_queue_name] = new Subject()
        }

        if(dead_letter_queue && !StubServiceMessagingAdapter.dlQueues[dead_letter_queue])
            StubServiceMessagingAdapter.dlQueues[dead_letter_queue] = new Subject()

        const sub = StubServiceMessagingAdapter.ioQueues[response_queue_name]
            .subscribe(async (response) => {

                try {
                    await callback(response as unknown as ResponseType)
                } catch(ex) {
                    if(dead_letter_queue) await this.sendDeadLetter(dead_letter_queue, response, ex as Error)
                }

            })

        return async () => sub.unsubscribe()

    }

    async subscribeToExchange<ResponseType extends DefaultServiceMessageType>(
        origin_queue_name: string,
        exchange_queue_name: string,
        callback: (response: ResponseType) => Promise<void>,
        dead_letter_queue?: string
    ) {

        throw new Error('Not implemented')
        
    }

    async subscribeToDLQ<DeadLetterType extends DefaultServiceMessageType>(
        dlq_name: string,
        callback: (dead_letter: DeadLetterType, error: Error) => Promise<void>
    ) {
        
        if(!StubServiceMessagingAdapter.dlQueues[dlq_name])
            StubServiceMessagingAdapter.dlQueues[dlq_name] = new Subject()

        const sub = StubServiceMessagingAdapter.dlQueues[dlq_name].subscribe(async (dead_letter) => {

            const error = this.getErrorFromDeadLetter(dead_letter)

            await callback(dead_letter as unknown as DeadLetterType, error)

        })

        return async () => sub.unsubscribe()

    }

    async dispose() { StubServiceMessagingAdapter.flush() }

    private static connectionResetEvents = new Subject<void>()

    /**
     * Test use only: dispatches connection reset event
     */
    public static resetConnection(){
        StubServiceMessagingAdapter.connectionResetEvents.next()
    }

    public static flush() {

        Object.keys(StubServiceMessagingAdapter.ioQueues)
            .map(queue => StubServiceMessagingAdapter.ioQueues[queue].complete())
        StubServiceMessagingAdapter.ioQueues = {}

        Object.keys(StubServiceMessagingAdapter.dlQueues)
            .map(queue => StubServiceMessagingAdapter.dlQueues[queue].complete())
        StubServiceMessagingAdapter.dlQueues = {}

    }

}