import 'mocha'
import { expect } from 'chai'
import { LeaderboardsProvider } from '../../../src/providers/Leaderboards.provider'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('LeaderboardsProvider integration testing', () => {

    const profiles = new ProfileDataProvider()
    const users = new UsersFactory()

    const lb = new LeaderboardsProvider(profiles)

    let u1: number, u2: number, u3: number

    before(async function(){

        await users.init()
        await profiles.onApplicationBootstrap()
        await lb.onApplicationBootstrap()

        const [user1, user2, user3] = await Promise.all([
            users.createUser(), users.createUser(), users.createUser()
        ])

        u1 = user1.id
        u2 = user2.id
        u3 = user3.id
        
        // warmup profiles data
        await Promise.all([u1, u2, u3].map(async u => await profiles.getProfile(u)))

    })

    after(async function(){

        for(let userId of [u1, u2, u3])
            await lb.flushEntries(userId)

        await lb.flushLeaderboardCache('lesson')
        await lb.onApplicationShutdown()
        await profiles.onApplicationShutdown()
        await users.destroy()

    })

    it('Get total ratings through users list: should succeed', async function(){

        const ratings = await profiles.getExtendedProfiles(
            await profiles.getProfilesByIds([u1, u2])
        )

        expect(ratings.length).eq(2)

        ratings.map(p => expect(p.rating).eq(0))

    })

})