import 'mocha'
import { RMQServiceMessagingAdapter } from '../../../src/modules/events/mq/adapters/RabbitMQ.adapter'
import { expect } from 'chai'
import { randomUUID } from 'crypto'
import { DefaultServiceMessageType } from '../../../src/modules/events/mq/adapters/ServiceMessageQueueAdapter'

describe('ServiceMessageQueue integration testing', () => {

    let adapter = new RMQServiceMessagingAdapter()

    adapter.setupCredentials({
        hostname: process.env.MQ_HOST,
        username: process.env.MQ_USER,
        password: process.env.MQ_PASS
    })

    after(async function(){

        await adapter.dispose()

    })

    it('Establish connection: should succeed', async function(){

        await adapter.connection()

    })

    it('Use connection awaiter second time: should re-use open connection', async function(){

        await adapter.connection()

    })

    it('Drop internal connection: should re-establish upon next `connect` call', async function(){

        await adapter['rabbit_connecton']!.close()

        await adapter.connection()

    })

    it('Dispose & re-establish: should error', async function(){

        await adapter.dispose()

        try {

            await adapter.connection()

        } catch(ex) {

            expect((ex as Error).message).match(/Adapter connection disposed/)

        }
        

    })

    describe('I/O tests', () => {

        let adapter = new RMQServiceMessagingAdapter()
        adapter.setupCredentials({
            hostname: process.env.MQ_HOST,
            username: process.env.MQ_USER,
            password: process.env.MQ_PASS
        })

        after(async function () {
            await adapter.dispose()
        })

        it('Send message to queue and consume: should succeed', async function(){

            const request_id = randomUUID()

            const consumed = await new Promise<DefaultServiceMessageType>(async (resolve) => {

                const cancel = await adapter.subscribeToQueue('test', async (message) => {

                    await cancel()
                    resolve(message)

                }, 'unknown_errors')

                adapter.sendMessage('test', { request_id }, { default_dlq: 'unknown_errors' })

            })

            expect(consumed).not.null.and.not.undefined
            expect(consumed.request_id).eq(request_id)

        })

        it('Send error letter to DLQ and consume: should succeed', async function(){

            const request_id = randomUUID()
            
            adapter.sendDeadLetter('unknown_errors', { request_id }, new Error('Arbitrary error'))

            const consumed = await new Promise<DefaultServiceMessageType>(async (resolve) => {

                const cancel = await adapter.subscribeToDLQ('unknown_errors', async (message) => {

                    await cancel()
                    resolve(message)

                })

            })

            expect(consumed).not.null.and.not.undefined
            expect(consumed.request_id).eq(request_id)

        })

    })

})