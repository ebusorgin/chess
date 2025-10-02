import { CacheQueueStorageAdapter } from "../../../src/modules/events/adapters/Cache.QueueStorageAdapter";
import { EventQueueConsumer } from "../../../src/modules/events/EventQueueConsumer.module";
import { GameEvent } from "../../../src/types/events/GameEvent.types";


export const consumeEventQueue = async (userId: number, timeout: number = 1_000) => {

    const consumer = new EventQueueConsumer<GameEvent<string, any>>(
            userId.toString(), new CacheQueueStorageAdapter<GameEvent<string, any>>(true)
        ),
        events: GameEvent<string, any>[] = []

    return await new Promise<GameEvent<string, any>[]>((resolve) => {

        let finalizer = setTimeout(() => {
            consumer.ackAll().then(() => {
                consumer.shutdown();
                resolve(events)
            })
        }, timeout)

        consumer.addListener('consumed', (items) => {

            clearTimeout(finalizer)
            events.push(...items)
            finalizer = setTimeout(() => {
                consumer.ackAll().then(() => {
                    consumer.shutdown();
                    resolve(events)
                })
            }, items.length ? 20 : timeout)

        }).init()

    })

}