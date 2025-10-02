import 'mocha'
import { expect } from 'chai'
import { ExternalUserAuthFactory } from '../../../src/providers/factory/ExternalAuth.factory'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('ExternalAuthFactory integration tests', () => {

    const factory = new ExternalUserAuthFactory()

    const users = new UsersFactory()

    let u1: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id

        await factory.init()

    })

    after(async function(){

        await factory.destroy()
        await users.destroy()

    })

    it('Get link with external uid by internal user id: should not exist', async function(){

        const link = await factory.getByUserId(u1, 'firebase')
        expect(link).null

    })

    it('Get link with internal user id by external uid: should not exist', async function(){

        const link = await factory.getByUid('user'+u1, 'firebase')
        expect(link).null

    })

    it('Create link between ext uid and internal user id: should succeed', async function(){

        const link = await factory.createLink(u1, 'user'+u1, 'firebase', 'dummy', '')
        expect(link.id).not.null.and.not.undefined
        expect(link.auth_type).eq('firebase')
        expect(link.uid).eq('user'+u1)
        expect(link.userId).eq(u1)

    })

    it('Check link existence in both ways: should exist', async function(){

        for(let link of await Promise.all([
            factory.getByUid('user'+u1, 'firebase'),
            factory.getByUserId(u1, 'firebase')
        ])) {
            expect(link).not.null.and.not.undefined
            expect(link!.id).above(0)
            expect(link!.auth_type).eq('firebase')
            expect(link!.uid).eq('user'+u1)
            expect(link!.userId).eq(u1)
        }

    })

    it('Remove link: should succeed', async function(){

        await factory.removeLink({ userId: u1 }, 'firebase')

    })

    it('Check link existence again: should not exist', async function(){

        for(let link of await Promise.all([
            factory.getByUid('user'+u1, 'firebae'),
            factory.getByUserId(u1, 'firebase')
        ])) {
            expect(link).null
        }

    })

})