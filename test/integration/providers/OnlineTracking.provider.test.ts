import 'mocha'
import { expect } from 'chai'
import { OnlineActivityTrackingProvider } from '../../../src/providers/OnlineActivityTracking.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { IUser } from '../../../src/types/model/User.model'
import { CacheClient } from '../../../src/modules/CacheClient.module'
import { IUserActivityUpdate } from '../../../src/types/events/service/ActivityUpdates.events'
import { randomUUID } from 'node:crypto'

describe('OnlineActivityTrackingProvider integration testing', () => {

    const provider = new OnlineActivityTrackingProvider()
    const users = new UsersFactory()
    const cache = new CacheClient()

    before(async function(){

        await users.init()
        await provider.onApplicationBootstrap()

    })

    after(async function(){

        await users.destroy()
        await provider.onApplicationShutdown()

    })

    describe('Activity update signals', () => {

        let user : IUser

        const connectionId = randomUUID()

        before(async function(){

            user = await users.createUser()

        })

        after(async function(){

            if(user) await users.deleteUser(user.id)

        })

        it('Send "online" update signal: should update user lastOnline and isOnline', async function(){

            const now = Date.now()
            await cache.publish<IUserActivityUpdate>('activity', { userId: user.id, type: 'online', connectionId })
            await new Promise(r => setTimeout(r, 50)) // wait for update to be received by provider

            const result = await provider.getUsersLastOnline([user.id])
            expect(result.length).eq(1)
            expect(result[0].userId).eq(user.id)
            expect(result[0].lastOnline).gte(now)
            expect(result[0].now).eq(true)

        })

        it('Send "offline" update signal" should update user lastOnline and isOnline', async function(){

            const now = Date.now()
            await cache.publish<IUserActivityUpdate>('activity', { userId: user.id, type: 'offline', connectionId })
            //TODO: prevent async multi writes made by broadcast over replicated service
            await new Promise(r => setTimeout(r, 100)) // wait for update to be received by provider

            const result = await provider.getUsersLastOnline([user.id])
            expect(result.length).eq(1)
            expect(result[0].userId).eq(user.id)
            expect(result[0].lastOnline).gte(now)
            expect(result[0].now).eq(false)

        })

    })

})