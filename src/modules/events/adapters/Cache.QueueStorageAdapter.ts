import { CacheClient } from "../../CacheClient.module";
import { DefaultEventItemType, EventQueueStorageAdapter } from "./QueueStorageAdatper.interface";

const eventQueueKey = (queue_id: string) => `evt_queue:${queue_id}`
const pushEventsKey = (queue_id: string) => `evt_rt:${queue_id}`
const eventBodyKey = (item_id: string) => `evt:${item_id}`

const DEFAULT_QUEUE_AFTERWRITE_TTL = 300; // 5 min

export class CacheQueueStorageAdapter<ItemType extends DefaultEventItemType>
implements EventQueueStorageAdapter<ItemType> {

    private cache: CacheClient;
    private subCache?: CacheClient;
    private initialized: boolean = false;

    /**
     * Redis cache adapter for event queues
     * @param duplex Defines orientation: duplex (both writes and queue subs) or producer (write-only)
     */
    constructor(private duplex: boolean = false){
        this.cache = new CacheClient()
        if(duplex) this.subCache = new CacheClient()
    }

    async init(): Promise<void> {
        await this.cache.connect()
        if(this.duplex) await this.subCache!.connect()
        if(this.initialized) return;
        this.initialized = true
    }
    
    async push(queue_id: string, items: ItemType[]): Promise<void> {

        if(queue_id == '' || queue_id == '0') return;
        
        await Promise.all(
            [
                this.cache.rpush(eventQueueKey(queue_id), items.map($ => $.id), DEFAULT_QUEUE_AFTERWRITE_TTL),,
                ...items.map($ => {
                    return this.cache.set(eventBodyKey($.id), $, DEFAULT_QUEUE_AFTERWRITE_TTL)
                }),
                ...items.map($ => {
                    return this.cache.publish(pushEventsKey(queue_id), $.id)
                })
            ]
        )

    }

    subscribe(queue_id: string, callback: (items: ItemType[]) => void, cancelSignal: AbortSignal): void {

        if(!this.duplex) throw new Error('Cannot use cache event queues adapter for subscribes in write-only mode')

        this.cache.lrange<string>(eventQueueKey(queue_id), 0, -1)
            .then(async (ids) => {
                const items : (ItemType | undefined)[] = await Promise.all(
                    ids.map(async id => {
                        const item = await this.cache.get<ItemType>(eventBodyKey(id)) as ItemType | undefined
                        if(!item) {
                            this.cache.lrem(eventQueueKey(queue_id), [id])
                        }
                        return item
                    })
                )
                callback(
                    items.filter(item => !!item)
                )
            })

        this.subCache!.subscribe<string>(pushEventsKey(queue_id), async event_id => {
            const item = await this.cache.get<ItemType>(eventBodyKey(event_id))
            if(item) callback([item])
        }).then(({ cancel }) => {
            cancelSignal.addEventListener('abort', cancel)
        })

    }
    

    async pull(queue_id: string, item_ids: ItemType["id"][]): Promise<number> {
        
        await this.cache.mdel(item_ids.map(id => eventBodyKey(id)))
        if(queue_id == '0') return 0 // no need to remove from queue for indefinite subscriber ID
        const counts = await this.cache.lrem(eventQueueKey(queue_id), item_ids)
        return counts.reduce((p, n) => p+n, 0)

    }

    async countPending(queue_id: string): Promise<number> {
        const len = await this.cache.llen(eventQueueKey(queue_id))
        return len
    }

    async returnToQueue(queue_id: string, events: ItemType[]): Promise<void> {
        await this.cache.lpush(queue_id, events)
    }

    async dump(queue_id: string) {

        const ids = await this.cache.lrange<string>(eventQueueKey(queue_id), 0, -1),
            items = await Promise.all(
                ids.map(async id => {

                    const item = await this.cache.get<ItemType>(eventBodyKey(id)) as ItemType | undefined
                    if(!item) this.cache.lrem(eventQueueKey(queue_id), [id])
                    return item

                })
            )

        return items.filter(item => !!item)

    }

    async flush(queue_id: string) {

        const ids = await this.cache.lrange<string>(eventQueueKey(queue_id), 0, -1)

        await Promise.all([
            ...ids.map(event_id => this.cache.del(event_id)),
            this.cache.del(eventQueueKey(queue_id))
        ])

    }

    async close() {
        await Promise.all([
            this.cache.disconnect(false),
            this.subCache ? this.subCache.disconnect(false) : new Promise<void>((r) => r())
        ])
    }

}