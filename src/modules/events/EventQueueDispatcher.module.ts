import { DefaultEventItemType, EventQueueStorageAdapter } from "./adapters/QueueStorageAdatper.interface";


export class EventQueueDispatcher<EventType extends DefaultEventItemType = DefaultEventItemType> {

    constructor(
        private adapter: EventQueueStorageAdapter<EventType>
    ){}

    async init(){
        await this.adapter.init()
    }

    async shutdown() {
        await this.adapter.close()
    }

    async dispatch(queue_id: string, events: EventType[]) {

        await this.adapter.push(queue_id, events)

    }

}