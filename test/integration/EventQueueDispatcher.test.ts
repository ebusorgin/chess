import 'mocha'
import { EventQueueDispatcher } from '../../src/modules/events/EventQueueDispatcher.module'
import { CacheQueueStorageAdapter } from '../../src/modules/events/adapters/Cache.QueueStorageAdapter'
import { GameEvent } from '../../src/types/events/GameEvent.types'
import { randomUUID } from 'crypto'
import { EventQueueConsumer } from '../../src/modules/events/EventQueueConsumer.module'
import { expect } from 'chai'
import { UsersFactory } from '../../src/providers/factory/Users.factory'

describe('EventQueueDispatcher integration tests', () => {

    const users = new UsersFactory()

    const createConsumerAdapter = () => new CacheQueueStorageAdapter<GameEvent<'dummy', Object>>(true)

    const dispatcher = new EventQueueDispatcher<GameEvent<'dummy', Object>>(
        new CacheQueueStorageAdapter(false)
    )

    let u1: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id

        await dispatcher.init()

    })

    after(async function(){

        await dispatcher.shutdown()
        await users.destroy()

    })

    it('Dispatch arbitrary event: should be received by a consumer', async function(){

        const event_id = randomUUID()

        await dispatcher.dispatch(u1.toString(), [{ type: 'dummy', id: event_id, data: {} }])

        const consumerAdapter = createConsumerAdapter()

        const result = await new Promise<GameEvent<'dummy', Object>>((resolve) => {

            const consumer = new EventQueueConsumer(u1.toString(), consumerAdapter)
            consumer.addListener('consumed', (items) => {
                items.map(item => {
                    if(item.type == 'dummy') {
                        consumer.ack(item.id)
                            .then(() => {
                                consumer.shutdown()
                                consumerAdapter.close()
                            })
                        resolve(item)
                    }
                })
            })
            consumer.init()

        })

        expect(result).not.undefined
        expect(result.id).eq(event_id)
        expect(result.type).eq('dummy')

    })

    it('Dispatch to awaiting consumer: should successfully deliver real-time event', async function(){

        const event_id = randomUUID(),
            consumerAdapter = createConsumerAdapter(),
            result = await new Promise<GameEvent<'dummy', Object>>((resolve) => {

                const consumer = new EventQueueConsumer(u1.toString(), consumerAdapter)
                consumer.addListener('consumed', (items) => {

                    items.map(item => {
                        if(item.type == 'dummy') {
                            consumer.ack(item.id)
                                .then(() => {
                                    consumer.shutdown()
                                    consumerAdapter.close()
                                })
                            resolve(item)
                        }
                    })
                    
                })
                consumer.init()

                setTimeout(() => {

                    dispatcher.dispatch(u1.toString(), [{ type: 'dummy', id: event_id, data: {} }])

                }, 500)

            })

        expect(result.id).eq(event_id)


    })

})