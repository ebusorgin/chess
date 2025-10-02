import 'mocha'
import { ProfilesFactory } from '../../../src/providers/factory/Profiles.factory'
import { expect } from 'chai'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('ProfilesFactory unit tests', () => {

    const factory = new ProfilesFactory()

    const users = new UsersFactory()

    let u1: number, u2: number, u3: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id
        u3 = (await users.createUser()).id

        await factory.init()
        
    })

    after(async function(){

        await Promise.all(
            [u1, u2, u3].map(userId => factory.deleteProfile(userId))
        )
        await factory.destroy()
        await users.destroy()

    })

    describe('Profiles CRU', () => {

        it('Create user profile from template: should succeed', async function() {

            const profile = await factory.createProfile({
                userId: u1, displayName: 'TestProfile',
                avatar: '', country: '', bio: '', hidden: false
            })

            expect(profile.id).above(0)
            expect(profile.userId).eq(u1)
            expect(profile.displayName).eq('TestProfile')

        })
        it('Get non existent user profile by user ID: should auto-create', async function(){

            const profile = await factory.getUserProfile(u2)

            expect(profile).not.undefined
            expect(profile.userId).eq(u2)
            expect(typeof(profile.displayName)).eq('string')

        })
        it('Get created user profiles: should succeed', async function(){

            const profiles = await Promise.all(
                [u1,u2].map(userId => factory.getUserProfile(userId))
            )

            profiles.map(profile => expect(profile).not.undefined)

        })
        it('Edit profile partial fields: should succeed & update data in storage', async function(){

            const edited = await factory.editProfile(u1, { displayName: 'TestProfileNameUpdated'})

            expect(edited.userId).eq(u1)
            expect(edited.displayName).eq('TestProfileNameUpdated')

        })

        it('Edit not yet existing profile: should auto create', async function(){

            const edited = await factory.editProfile(u1, { displayName: 'TestUser' })
            expect(edited).not.undefined
            expect(edited.displayName).eq('TestUser')

        })

    })

    describe('Profiles search', () => {

        it('Find profiles by partial name: should succeed', async function(){

            const found = await factory.findProfileByName('Test', 0, 10)

            expect(found.length).gte(1)

            expect(found[0].userId).eq(u1)

        })

    })


})