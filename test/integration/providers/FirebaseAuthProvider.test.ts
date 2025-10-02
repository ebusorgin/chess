Error.stackTraceLimit = Infinity

import 'mocha'
import { expect } from 'chai'
import { FirebaseAuthProvider } from '../../../src/providers/auth/FirebaseAuth.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { ProfilesFactory } from '../../../src/providers/factory/Profiles.factory'
import { ExternalUserAuthFactory } from '../../../src/providers/factory/ExternalAuth.factory'

describe('FirebaseAuthProvider integration tests', () => {

    const users = new UsersFactory(),
        profiles = new ProfilesFactory(),
        ext = new ExternalUserAuthFactory()

    const provider = new FirebaseAuthProvider()

    let u1: number

    before(async function(){

        await users.init()
        
        u1 = (await users.createUser()).id
        
        await profiles.init()
        await ext.init()
        await provider.onApplicationBootstrap()

    })

    after(async function(){

        if(tokenUserId) {

            await users.deleteUser(tokenUserId)
            await profiles.deleteProfile(tokenUserId)
            await ext.removeLink({ userId: tokenUserId }, 'firebase')

        }
        await users.destroy()
        await profiles.destroy()
        await ext.destroy()
        await provider.onApplicationShutdown()

    })

    let authToken: string, tokenUserId: number

    it('Verify ID token: should succeed', async function(){

        this.timeout(30_000)

        const token = await provider.generateCustomIdToken('firebase-user'+u1),
            valid = await provider.verifyIdToken(token)

        expect(valid.uid).eq('firebase-user'+u1)

        authToken = token

    })

    it('Authenticate using legit token: should succeed & create user & profile', async function(){

        if(!authToken) throw new Error('Previous test failed')

        const userId = await provider.authenticateWithToken(authToken),
            user = await users.getUser(userId),
            profile = await profiles.getUserProfile(userId),
            link = await ext.getByUserId(userId, 'firebase')

        expect(userId).above(0)
        expect(user).not.null.and.not.undefined
        expect(user!.id).eq(userId)
        expect(profile).not.null.and.not.undefined
        expect(profile.userId).eq(userId)
        expect(link).not.null.and.not.undefined
        expect(link!.uid).eq('firebase-user'+u1)
        expect(link!.userId).eq(userId)

        tokenUserId = userId

    })

    it('Update user email in Firebase: should succeed', async function(){
        
        let userdata = await provider.getFirebaseUser(tokenUserId)
        expect(userdata).not.null.and.not.undefined

        const email = await provider.updateFirebaseUserEmail('firebase-user'+u1, 'testuser'+u1+'@example.com')

        expect(email).eq('testuser'+u1+'@example.com')

    })

    it('Get user email from Firebase using UID: should succeed', async function(){
        
        const email = await provider.getFirebaseUserEmailByUid('firebase-user'+u1)

        expect(email).eq('testuser'+u1+'@example.com')

    })

    it('Delete user profile: should succeed', async function(){

        let userdata = await provider.getFirebaseUser(tokenUserId)
        expect(userdata).not.null.and.not.undefined

        await provider.deleteUserUID(tokenUserId)

        userdata = await provider.getFirebaseUser(tokenUserId)
        expect(userdata).null

    })

})