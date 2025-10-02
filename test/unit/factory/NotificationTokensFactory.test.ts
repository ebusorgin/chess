import 'mocha'
import { expect } from 'chai'
import { NotificationTokensFactory } from '../../../src/providers/factory/NotificationTokens.factory'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('NotificationTokensFactory unit tests', () => {

    const factory = new NotificationTokensFactory()

    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){
        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        await factory.init()
    })

    after(async function(){
        await factory.removeTokens(u1, 'x-chess-ios/35 (iPhone16,2; iOS 17.0.2) 5G')
        await factory.removeTokens(u1, 'x-chess-ios/35 (iPhone16,2; iOS 17.0.2) 5G')
        await factory.destroy()
        await users.destroy()
    })

    it('Get user notification tokens list: should be empty', async function(){

        const tokens = await factory.getUserTokens([u1])
        expect(tokens.length).eq(0)

    })
    it('Upsert new token: should succeed & produce new entry', async function(){

        const upsert = await factory.upsertToken(u1, 'vapid', '12345', 'x-chess-ios/35 (iPhone16,2; iOS 17.0.2) 5G')
        expect(upsert).not.undefined
        expect(upsert.id).not.undefined
        expect(upsert.type).eq('vapid')
        expect(upsert.value).eq('12345')

    })
    it('Get tokens list: should contain previously added token', async function(){

        const tokens = await factory.getUserTokens([u1])
        expect(tokens.length).eq(1)
        expect(tokens[0].id).not.undefined
        expect(tokens[0].type).eq('vapid')
        expect(tokens[0].value).eq('12345')

    })
    it('Upsert same token again: should update previous token value', async function(){

        const upsert = await factory.upsertToken(u1, 'vapid', '123456', 'x-chess-ios/35 (iPhone16,2; iOS 17.0.2) 5G')
        expect(upsert).not.undefined
        expect(upsert.id).not.undefined
        expect(upsert.type).eq('vapid')
        expect(upsert.value).eq('123456')

    })
    it('Get tokens lit again: should contain only one instance of same token', async function(){

        const tokens = await factory.getUserTokens([u1])
        expect(tokens.length).eq(1)
        expect(tokens[0].id).not.undefined
        expect(tokens[0].type).eq('vapid')
        expect(tokens[0].value).eq('123456')

    })
    it('Add token of another type: should be listed alongside with previously upserted', async function(){

        const upsert = await factory.upsertToken(u1, 'fcm', '123', 'x-chess-ios/35 (iPhone16,2; iOS 17.0.2) 5G')
        expect(upsert).not.undefined
        expect(upsert.id).not.undefined
        expect(upsert.type).eq('fcm')
        expect(upsert.value).eq('123')

        const tokens = await factory.getUserTokens([u1])
        expect(tokens.length).eq(2)

    })
    it('Add new token of previously added type for another device: should be added instead of upsert', async function(){

        const add = await factory.addToken(u1, 'vapid', '3456', 'x-chess-android/35 (iPhone16,2; iOS 17.0.2) 5G')
        expect(add).not.undefined
        expect(add.id).not.undefined
        expect(add.type).eq('vapid')
        expect(add.value).eq('3456')

        const tokens = await factory.getUserTokens([u1])
        expect(tokens.length).eq(3)

    })

    it('Add new token of existing type and value: should use existing entry instead', async function(){

        const add = await factory.addToken(u1, 'vapid', '123456', 'x-chess-ios/35 (iPhone16,2; iOS 17.0.2) 5G')
        expect(add).not.undefined
        expect(add.id).not.undefined
        expect(add.type).eq('vapid')
        expect(add.value).eq('123456')

        const tokens = await factory.getUserTokens([u1])
        expect(tokens.length).eq(3)

    })

    it('List offline users tokens: should succeed & include latest tokens', async function(){

        const tokens = await factory.listOfflineUsersTokens(10, 0)
        expect(tokens.length).eq(3)
        tokens.map(t => {
            expect(t.token).not.undefined
            expect(['ios', 'android']).contain(t.platform)
            expect(t.userId).eq(u1)
        })

    })

    it('Add same token to another user: should deduplicate by changing token ownership', async function(){

        const add = await factory.addToken(u2, 'vapid', '123456', 'x-chess-ios/35 (iPhone16,2; iOS 17.0.2) 5G')
        expect(add).not.undefined
        expect(add.id).not.undefined
        expect(add.type).eq('vapid')
        expect(add.value).eq('123456')

        const tokens = await factory.getUserTokens([u2])
        expect(tokens.length).eq(1)
        const tokens_u1 = await factory.getUserTokens([u1])
        expect(tokens_u1.length).eq(2)

        const offline = await factory.listOfflineUsersTokens(10, 0)
        expect(offline.length).eq(3)

    })

})