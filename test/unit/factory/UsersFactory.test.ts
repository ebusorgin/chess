import 'mocha'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { expect } from 'chai'

describe('UsersFactory unit tests', () => {

    const factory = new UsersFactory()

    before(async function(){

        await factory.init()

    })

    after(async function(){

        await factory.destroy()

    })

    describe('Create & find user', () => {

        let userId : number

        it('Create new user: should succeed', async function(){

            const user = await factory.createUser()
    
            expect(user).not.null.and.not.undefined
            expect(user.createdAt).lte(new Date().getTime())
            expect(typeof(user.id)).eq('number')
            expect(user.id).above(0)

            userId = user.id
    
        })

        it('Find user by ID: should succeed', async function(){

            const user = await factory.getUser(userId)

            expect(user).not.null.and.not.undefined
            expect(user!.id).eq(userId)

        })

        it('Request user last online timestamp: should be zero', async function(){

            const result = await factory.getUsersOnline([userId])
            expect(result.length).eq(1)
            expect(result[0].userId).eq(userId)
            expect(result[0].lastOnline).eq(0)

        })

        it('Update last online counter & check again: should return updated value', async function(){

            const now = Date.now()
            await factory.updateLastOnline(userId, true)

            const result = await factory.getUsersOnline([userId])
            expect(result.length).eq(1)
            expect(result[0].userId).eq(userId)
            expect(result[0].lastOnline).gte(now)
            expect(result[0].now).eq(true)


        })

    })

    

})