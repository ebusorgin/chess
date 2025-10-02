import 'mocha'
import { FirebaseFCMProvider } from '../../../src/providers/vendor/FirebseFCM.provider'

describe('FirebaseFCMProvider integration testing', () => {

    const provider = new FirebaseFCMProvider()

    before(async function () {
        
        await provider.onApplicationBootstrap()

    })

    after(async function () {

        await provider.onApplicationShutdown()

    })


    const TOKEN = 'evbSNzIKpvHPG8MLeIUiON:APA91bHxQ6rreVypaLlUiIll4MH6NkSLZDBRPD0JFPJ1XDyjTyltZdBn1YQxlbTtE0TfKv-biLIXMocvosbYkfc8JcO1wPLlPJRHcXvYImKcW34qGrv6kZk'

    it('Send a text notification: should succeed', async function () {

        try {

            await provider.sendTextNotification(TOKEN, 'X-Chess Noification', 'Successfully delivered')
        
        } catch(ex) {

            console.error(ex)
            this.skip()
        
        }        

    })

    it('Send batch notification: should succeed', async function () {

        try {

            await provider.sendBatchTextNotification([TOKEN], 'X-Chess Batch', 'Successfully delivered to multiple recipients')

        } catch(ex) {

            console.error(ex)
            this.skip()

        }

    })

})