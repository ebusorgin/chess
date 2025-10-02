import 'mocha'
import { StubServiceMessagingAdapter } from '../../../src/modules/events/mq/adapters/StubMessageQueueAdapter'
import { randomUUID } from 'crypto'
import { DefaultServiceMessageType } from '../../../src/modules/events/mq/adapters/ServiceMessageQueueAdapter'
import { expect } from 'chai'

describe('ServiceMessageQueue unit test', () => {

    describe('StubQueueAdapter unit testing', () => {

        before(() => StubServiceMessagingAdapter.flush())
        after(() => StubServiceMessagingAdapter.flush())

        it('Subscribe to queue and send a message: should react upon message arrival', async function(){

            const adapter = new StubServiceMessagingAdapter(),
                request_id = randomUUID()

            const result = await new Promise<DefaultServiceMessageType>((resolve) => {

                adapter.subscribeToQueue('test', async (response) => resolve(response), 'trash')

                adapter.sendMessage('test', { request_id, arbitrary: 'foobar' }, { default_dlq: 'trash' })

            })

            expect(result).not.null.and.not.undefined
            expect(result.request_id).eq(request_id)
            expect(result.arbitrary).eq('foobar')

        })

    })

})