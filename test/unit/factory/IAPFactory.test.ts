import 'mocha'
import { expect } from 'chai'
import { InAppPurchasesFactory } from '../../../src/providers/factory/InAppPurchases.factory'
import { randomUUID } from 'crypto'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('IAPFactory unit tests', () => {

    const factory = new InAppPurchasesFactory()

    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await users.init()
        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        await factory.init()
        
    })

    after(async function(){

        await factory.removeSubscriptions(u1.toString())
        await factory.removeSubscriptions(u2.toString())
        await factory.destroy()
        await users.destroy()

    })

    it('List new user subscriptions: should be empty', async function(){

        const list = await factory.getSubscriptions(u1.toString())
        expect(list.length).eq(0)

    })

    let purchase_id = randomUUID()

    it('Upsert new subscription: should be listed further', async function(){

        const iat = Date.now()
        await factory.updateSubscription(u1.toString(), null, 'xc_monthly', purchase_id, Date.now() + 86_400_000)
        const list = await factory.getSubscriptions(u1.toString())
        expect(list.length).eq(1)
        const sub = list[0]
        expect(sub).not.undefined
        expect(sub.app_user_id).eq(u1.toString())
        expect(sub.iat).gte(iat)
        expect(sub.expiry).gt(Date.now())
        expect(sub.purchase_id).eq(purchase_id)

    })

    it('Update existing subscription: should not produce new entry', async function(){

        const iat = Date.now()
        await factory.updateSubscription(u1.toString(), null, 'xc_monthly', purchase_id, Date.now() + 86_400_000)
        const list = await factory.getSubscriptions(u1.toString())
        expect(list.length).eq(1)
        const sub = list[0]
        expect(sub).not.undefined
        expect(sub.app_user_id).eq(u1.toString())
        expect(sub.iat).gte(iat)
        expect(sub.expiry).gt(Date.now())
        expect(sub.purchase_id).eq(purchase_id)

    })

    it('Schedule subscription transfer: should produce pending transfer entry', async function(){

        await factory.scheduleTransfers(u1.toString(), 'anon'+u2)

        let list = await factory.getPendingTransferRecipients(100, 0)

        // should not queue a transfer unless user have notified a server about successful login
        expect(list.length).eq(0)

        await factory.scheduleTransfersExecution(['anon'+u2])

        list = await factory.getPendingTransferRecipients(100, 0)

        expect(list.length).eq(1)

        expect(list).contain('anon'+u2)

    })

    it('Proceed with scheduled IAP transfer: should update subscriptions and resolve transfer', async function(){

        await factory.resolveTransfers('anon'+u2, u2.toString())

        const list = await factory.getSubscriptions(u2.toString())

        expect(list.length).eq(1)

        const sub = list[0]

        expect(sub.app_user_id).eq(u2.toString())
        expect(sub.prev_user_id).eq(u1.toString())

        const active = await factory.getUsersActiveSubscriptions([u1.toString(), u2.toString()]),
            active_u1 = active.find(a => a.app_user_id === u1.toString())!,
            active_u2 = active.find(a => a.app_user_id === u2.toString())!

        expect(active_u1).not.undefined
        expect(active_u2).not.undefined

        expect(active_u1.hasSubscription).eq(false)
        expect(active_u2.hasSubscription).eq(true)

    })

})