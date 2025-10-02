import { EventEmitter } from "stream"
import { DefaultEventItemType, EventQueueStorageAdapter } from "./adapters/QueueStorageAdatper.interface";

export declare interface EventQueueConsumer<ItemType extends DefaultEventItemType = { id: string }> {

    emit(event_type: 'ack', event_id: string): boolean
    emit(event_type: 'consumed', items: ItemType[]): boolean

    addListener(event_type: 'ack', listener: (event_id: string) => void): this
    removeListener(event_type: 'ack', listener: (event_id: string) => void): this

    addListener(event_type: 'consumed', listener: (items: ItemType[]) => void): this
    removeListener(event_type: 'consumed', listener: (items: ItemType[]) => void): this

    removeAllListeners(event_type: 'consumed'): this;

}

export class EventQueueConsumer<ItemType extends DefaultEventItemType = { id: string }> 
extends EventEmitter {

    private cancelCurrent = new AbortController();

    constructor(
        private queue_id: string,
        private adapter: EventQueueStorageAdapter<ItemType>,
    ){
        super()
        this.addListener('ack', (queue_id) => this.ack(queue_id))
    }

    async init() {

        await this.adapter.init()
        this.initQueueConsumption()
        return this

    }

    shutdown(){

        this.cancelCurrent.abort()
        this.removeAllListeners('consumed')
        
    }

    private async initQueueConsumption(){

        this.adapter.subscribe(this.queue_id, items => {

            this.emit('consumed', items)

        }, this.cancelCurrent.signal)

    }

    async ack(event_id: string) {

        await this.adapter.pull(this.queue_id, [event_id])

    }

    async ackAll(){

        await this.adapter.flush(this.queue_id)

    }

}