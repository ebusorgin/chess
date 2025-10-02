import 'mocha'

import { expect } from 'chai'

import { UserRestrictionsProvider } from '../../../src/providers/UserRestrictions.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { IUserReport } from '../../../src/types/model/UserReports.model'

describe('UserRestrictionsProvider integration tests', () => {

    const provider = new UserRestrictionsProvider()

    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await provider.onApplicationBootstrap()
        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

    })

    after(async function(){

        await provider.onApplicationShutdown()
        await users.destroy()

    })

    describe('Applying restrictions', () => {

        it('Should apply a restriction to a user', async () => {

            await provider.addUserRestriction('ban', 'user_id', u1.toString(), Date.now() + 1000)

            const restricted = await provider.hasRestriction('user_id', u1.toString(), 'ban')

            expect(restricted).to.be.true
            
        })

        it('Should refresh existing restriction without creating new entry of the same type', async () => {

            await provider.addUserRestriction('ban', 'user_id', u1.toString(), Date.now() + 2000)

            const restricted = await provider.hasRestriction('user_id', u1.toString(), 'ban')

            expect(restricted).to.be.true

        })

        it('Should modify restriction expiry on restriction removal', async () => {

            await provider.removeRestrictions('user_id', u1.toString())

            const restricted = await provider.hasRestriction('user_id', u1.toString(), 'ban')

            expect(restricted).to.be.false
        })
        
    })

    describe('Initiator permits', () => {

        it('Should add a permit for a user', async () => {

            await provider.addInitiator(u1)

            const hasPermit = await provider.hasInitiatorPermit(u1)

            expect(hasPermit).to.be.true

        })

        it('Should remove a permit for a user', async () => {

            await provider.removeInitiator(u1)

            const hasPermit = await provider.hasInitiatorPermit(u1)

            expect(hasPermit).to.be.false

        })

    })

    describe('Automated restrictions on reports sent by initiators', () => {

        before(async function(){

            await provider.addInitiator(u1)
            await provider.removeRestrictions('user_id', u2.toString())

        })

        after(async function(){

            await provider.removeInitiator(u1)
            await provider.removeRestrictions('user_id', u2.toString())

        })

        it('Send report againt user avatar by initator: should auto create avatar_change restriction', async () => {

            const report: IUserReport = {
                type: 'complaint',
                from: u1,
                subject: 'avatar',
                subject_id: u2,
                message: 'Generated test avatar complaint',
                meta: '',
                iat: Date.now(),
                tags: ''
            }

            await provider.applyRestrictionsOnInitiatorReport(report)

            const restricted = await provider.hasRestriction('user_id', u2.toString(), 'avatar_change')

            expect(restricted).to.be.true

        })

    })

})