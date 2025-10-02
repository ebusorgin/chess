import 'mocha'
import { expect } from 'chai'
import { PaywallProvider } from '../../../src/providers/Paywall.provider'
import { InAppPurchasesFactory } from '../../../src/providers/factory/InAppPurchases.factory'
import { randomUUID } from 'crypto'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('PaywallProvider integration testing', () => {

    const iap = new InAppPurchasesFactory()

    const pw = new PaywallProvider()

    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        await iap.init()
        await pw.onApplicationBootstrap()

    })

    after(async function(){

        await iap.removeSubscriptions(u1.toString(), 'testvip')

        await pw.onApplicationShutdown()
        await iap.destroy()
        await users.destroy()

    })

    it('Register paywall condition: should succeed & return valid access permissions', async function(){

        pw.setup(
            'testpermit', /^testvip*/,
            async (userId: string) => userId == u1.toString() ? { limited: true } : { limited: false }
        )

    })

    it('Verify permisson according to handler condition: should succeed', async function(){

        let permit = await pw.hasAccess(u1.toString(), 'testpermit')
        expect(permit.limited).eq(true)

        permit = await pw.hasAccess(u2.toString(), 'testpermit')
        expect(permit.limited).eq(false)

    })

    it('Verify permission according to purchased product presence: should succeed', async function(){

        await iap.updateSubscription(u1.toString(), null, 'testvip', randomUUID(), Date.now() + 200)
        let permit = await pw.hasAccess(u1.toString(), 'testpermit')
        expect(permit.limited).eq(false)

    })

    it('Verify permission against expired product subscription: should not permit', async function(){

        // wait for current subscription to expire
        await new Promise(r => setTimeout(r, 200))

        let permit = await pw.hasAccess(u1.toString(), 'testpermit')
        expect(permit.limited).eq(true)

    })

})