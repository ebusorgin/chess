import { Subject } from "rxjs";
import { DefaultEventItemType, EventQueueStorageAdapter } from "./QueueStorageAdatper.interface";


export class StubQueueStorageAdapter<ItemType extends DefaultEventItemType> implements EventQueueStorageAdapter<ItemType> {

    private static storage : {[queue_id: string]: {[item_id: string]: DefaultEventItemType}} = {}
    private static queues: {[queue_id: string]: DefaultEventItemType['id'][]} = {}
    private static push_events: {[queue_id: string] : Subject<string>} = {}
    private static pull_events: {[queue_id: string]: Subject<number>} = {}

    private warmupQueue(queue_id: string){
        if(!StubQueueStorageAdapter.storage[queue_id])
            StubQueueStorageAdapter.storage[queue_id] = {}
        if(!StubQueueStorageAdapter.queues[queue_id])
            StubQueueStorageAdapter.queues[queue_id] = []
        if(!StubQueueStorageAdapter.push_events[queue_id]) 
            StubQueueStorageAdapter.push_events[queue_id] = new Subject()
        if(!StubQueueStorageAdapter.pull_events[queue_id]) 
            StubQueueStorageAdapter.pull_events[queue_id] = new Subject()
    }

    async init(){}

    async push(queue_id: string, items: ItemType[]) {

        this.warmupQueue(queue_id)
        
        items.map($ => {
            StubQueueStorageAdapter.storage[queue_id][$.id] = $
            StubQueueStorageAdapter.queues[queue_id].push($.id)
            StubQueueStorageAdapter.push_events[queue_id].next($.id)
        })

    }

    subscribe(queue_id: string, callback: (items: ItemType[]) => void, cancel: AbortSignal): void {
        
        this.warmupQueue(queue_id)

        const preserved = Object.keys(StubQueueStorageAdapter.storage[queue_id])
            .map(id => StubQueueStorageAdapter.storage[queue_id][id])
            .filter(item => !!item)

        callback(preserved as ItemType[])

        const sub = StubQueueStorageAdapter.push_events[queue_id].subscribe(id => {
            const item = StubQueueStorageAdapter.storage[queue_id][id]
            if(item) callback([item] as ItemType[])
        })

        cancel.addEventListener('abort', () => sub.unsubscribe())

    }

    async pull(queue_id: string, item_ids: ItemType['id'][]) {

        this.warmupQueue(queue_id)
        const prevLength = StubQueueStorageAdapter.queues[queue_id].length
        StubQueueStorageAdapter.queues[queue_id] = StubQueueStorageAdapter.queues[queue_id]
            .filter($ => item_ids.indexOf($) != -1)
        item_ids.map(id => delete StubQueueStorageAdapter.storage[queue_id][id])

        const amount = prevLength - StubQueueStorageAdapter.queues[queue_id].length

        StubQueueStorageAdapter.pull_events[queue_id].next(amount)

        return amount

    }

    onQueuePull(queue_id: string, callback: (amount: number) => void): { cancel: () => void } {
        this.warmupQueue(queue_id)
        const sub = StubQueueStorageAdapter.pull_events[queue_id].subscribe(callback)
        return { cancel: () => sub.unsubscribe() }
    }

    async countPending(queue_id: string): Promise<number> {
        this.warmupQueue(queue_id)
        return StubQueueStorageAdapter.queues[queue_id] ?
            StubQueueStorageAdapter.queues[queue_id].length : 0
    }

    async dump(queue_id: string) {

        return StubQueueStorageAdapter.queues[queue_id]
            .map(item_id => StubQueueStorageAdapter.storage[queue_id][item_id])
            .filter(item => !!item) as ItemType[]

    }

    async flush(queue_id: string) {

        delete StubQueueStorageAdapter.queues[queue_id]
        delete StubQueueStorageAdapter.storage[queue_id]

    }

    async close(): Promise<void> {
        
    }

}