import 'mocha'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'
import { expect } from 'chai'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('ProfilesDataProvider integration tests', () => {

    const provider = new ProfileDataProvider()

    const users = new UsersFactory()

    let userId: number

    before(async function(){

        await provider.onApplicationBootstrap()
        await users.init()

        userId = (await users.createUser()).id

        const existing = await provider.findProfiles('TestProfileNameUpdated', 0, 10)
        if(existing.length) await provider.deleteProfile(existing[0].userId)

    })

    after(async function(){

        await provider.deleteProfile(userId, true)
        await provider.onApplicationShutdown()

    })

    describe('Profiles CRU', () => {

        it('Get non existent user profile by user ID: should auto-create', async function(){

            const profile = await provider.getProfile(userId)

            expect(profile).not.undefined
            expect(profile.userId).eq(userId)
            expect(typeof(profile.displayName)).eq('string')

        })

        it('Edit profile partial fields: should succeed & update data in storage', async function(){

            const edited = await provider.editProfile(userId, { displayName: 'TestProfileNameUpdated'})

            expect(edited.userId).eq(userId)
            expect(edited.displayName).eq('TestProfileNameUpdated')

        })

    })

    describe('Profiles search', () => {

        it('Find profiles by partial name: should succeed', async function(){

            const found = await provider.findProfiles('TestProfile', 0, 10)

            expect(found.length).eq(1)

            expect(found[0].userId).eq(userId)

        })

    })

})