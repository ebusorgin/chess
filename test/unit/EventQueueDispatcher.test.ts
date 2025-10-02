import 'mocha'
import { EventQueueDispatcher } from '../../src/modules/events/EventQueueDispatcher.module'
import { GameEvent } from '../../src/types/events/GameEvent.types'
import { randomUUID } from 'crypto'
import { EventQueueConsumer } from '../../src/modules/events/EventQueueConsumer.module'
import { expect } from 'chai'
import { StubQueueStorageAdapter } from '../../src/modules/events/adapters/Stub.QueueStorageAdapter'
import { UsersFactory } from '../../src/providers/factory/Users.factory'

describe('EventQueueDispatcher unit tests', () => {

    const createConsumerAdapter = () => new StubQueueStorageAdapter<GameEvent<'dummy', Object>>()

    const dispatcher = new EventQueueDispatcher<GameEvent<'dummy', Object>>(
        new StubQueueStorageAdapter<GameEvent<'dummy', Object>>()
    )

    const users = new UsersFactory()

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

})