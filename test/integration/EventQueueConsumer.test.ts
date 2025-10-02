import 'mocha'
import { EventQueueConsumer } from '../../src/modules/events/EventQueueConsumer.module'
import { expect } from 'chai'
import { CacheQueueStorageAdapter } from '../../src/modules/events/adapters/Cache.QueueStorageAdapter'
import { DefaultEventItemType } from '../../src/modules/events/adapters/QueueStorageAdatper.interface'
import { UsersFactory } from '../../src/providers/factory/Users.factory'

describe('EventQueueConsumer integration tests', () => {

    const users = new UsersFactory()

    const adapter = new CacheQueueStorageAdapter(true)

    let u1: number

    before(async function(){

        await users.init()
        u1 = (await users.createUser()).id
        await adapter.init()

    })

    after(async function(){

        await adapter.close()
        await users.destroy()

    })

    describe('Consumer data flow', () => {

        after(async function(){

            if(secondConsumer) secondConsumer.shutdown()

        })

        let consumer : EventQueueConsumer

        before(async function(){

            consumer = new EventQueueConsumer(u1.toString(), adapter)

        })
    
        it('Push items into queue for consumption: should succeed', async function(){

            await adapter.push(u1.toString(), [{ id: '1' }, { id: '2' }])

        })

        it('Establish consumer instance & consume: should succeed', async function(){

            const items = await new Promise<{id: string}[]>((resolve) => {

                consumer.addListener('consumed', (items) => resolve(items))
                consumer.init()

            })

            expect(items.length).eq(2)
    
        })

        it('Obtain unacknowledged delivery stack: should match consumed items count', async function(){

            const pending = await adapter.countPending(u1.toString())

            expect(pending).eq(2)

        })

        it('Send delivery acknowledgement signal for all items: should reduce noAckStack after each', async function(){

            const cancel = new AbortController()

            let stack = await new Promise<DefaultEventItemType[]>((resolve) => {
                adapter.subscribe(u1.toString(), resolve, cancel.signal)
            })

            cancel.abort()

            for(let item of stack) await consumer.ack(item.id)

            const remaining = await adapter.countPending(u1.toString())

            expect(remaining).eq(0)

        })

        it('Deliver more events to consumer stack: should succeed (durability)', async function(){

            await adapter.push(u1.toString(), [{ id: '3' }, { id: '4' }])

        })

        let secondConsumer: EventQueueConsumer

        it('Repeat flow on second consumer: should obtain previously undelivered events (durability)', async function(){

            secondConsumer = new EventQueueConsumer(u1.toString(), adapter)

            secondConsumer.init()
            
            const stack: DefaultEventItemType[] = [];

            await new Promise<void>((resolve) => {

                secondConsumer.addListener('consumed', items => {
                    stack.push(...items);
                    resolve()
                })

                consumer.shutdown()

            })

            expect(stack.length).eq(2)
            expect(stack.find($ => $.id == '3')).not.undefined
            expect(stack.find($ => $.id == '4')).not.undefined

            await adapter.pull(u1.toString(), ['3', '4'])

        })

    })

})