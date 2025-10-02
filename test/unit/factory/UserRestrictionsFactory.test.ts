import 'mocha'

import { expect } from 'chai'
import { UserRestrictionsFactory } from '../../../src/providers/factory/UserRestrictions.factory'
import { RestrictionInitiatorsFactory } from '../../../src/providers/factory/RestrictionInitiators.factory'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { DbUserRestriction } from '../../../src/model/db/UserRestrictions.dbmodel'

describe('UserRestrictionsFactory unit tests', () => {

    const restrictions = new UserRestrictionsFactory(),
        initiators = new RestrictionInitiatorsFactory(),
        users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await restrictions.init()
        await initiators.init()
        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

    })

    after(async function(){

        await restrictions.destroy()
        await initiators.destroy()
        await users.destroy()

    })

    describe('Applying restrictions', () => {

        it('Should apply a restriction to a user', async () => {

            await restrictions.addUserRestriction('ban', 'user_id', u1.toString(), Date.now() + 1000)

            const restricted = await restrictions.hasRestriction('user_id', u1.toString(), 'ban')

            expect(restricted).to.be.true
            
        })

        it('Should refresh existing restriction without creating new entry of the same type', async () => {

            await restrictions.addUserRestriction('ban', 'user_id', u1.toString(), Date.now() + 2000)

            const count = await restrictions.db.count(DbUserRestriction, { where: { type: 'ban', target: u1.toString() } })

            expect(count).to.be.equal(1)

        })

        it('Should modify restriction expiry on restriction removal', async () => {

            await restrictions.removeRestrictions('user_id', u1.toString())

            const restricted = await restrictions.hasRestriction('user_id', u1.toString(), 'ban')

            expect(restricted).to.be.false
            
        })
        
    })

    describe('Assigning restriction initiators', () => {

        it('Should assign a restriction initiator to a user', async () => {

            await initiators.addRestrictionInitiatorPermit(u1)

            const hasInitiator = await initiators.hasInitiatorPermit(u1)

            expect(hasInitiator).to.be.true
            
        })

        it('Should remove restriction initiator from a user', async () => {

            await initiators.removeRestrictionInitiatorPermit(u1)

            const hasInitiator = await initiators.hasInitiatorPermit(u1)

            expect(hasInitiator).to.be.false
            
        })

        
    })
    
})