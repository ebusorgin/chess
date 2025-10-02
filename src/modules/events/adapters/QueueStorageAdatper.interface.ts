

export type DefaultEventItemType = { id: string, [key: string]: any}

export declare interface EventQueueStorageAdapter<ItemType extends DefaultEventItemType> {

    init(): Promise<void>

    push(queue_id: string, item: ItemType[]): Promise<void>

    subscribe(queue_id: string, callback: (items: ItemType[]) => void, cancel: AbortSignal): void

    pull(queue_id: string, item_ids: ItemType['id'][]): Promise<number>

    countPending(queue_id: string): Promise<number>

    close(): Promise<void>

    dump(queue_id: string): Promise<ItemType[]>;

    flush(queue_id: string): Promise<void>;

}