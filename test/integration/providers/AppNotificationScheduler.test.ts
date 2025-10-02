import 'mocha'
import { expect } from 'chai'
import { AppNotificationDispatcher, AppNotificationScheduler } from '../../../src/providers/NotificationScheduler.provider'
import { FirebaseFCMProvider } from '../../../src/providers/vendor/FirebseFCM.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { NotificationTokensFactory } from '../../../src/providers/factory/NotificationTokens.factory'
import { DbNotificationToken } from '../../../src/model/db/NotificationToken.dbmodel'

describe('AppNotificationScheduler integration testing', () => {

    const msgprovider = new FirebaseFCMProvider()

    const provider = new AppNotificationScheduler(msgprovider)

    const dispatcher = new AppNotificationDispatcher()

    const users = new UsersFactory(),
        tokens = new NotificationTokensFactory()

    const DUMMY_TOKEN = 'fek_8QzdaO7C7JzIgNC-K3:APA91bHx-w8Cb6nOE2FiV6e9HhryDU4cFkeTM1zncE6PwzZcQn4rxvPmI1ADOcmVyZTv1GfprfqnaiFzQ5DruCiPXdwSEpPjhsGX1wZR5UGH_N9wzUfs4Ts'

    let userId : number

    before(async function(){

        msgprovider.onApplicationBootstrap()

        await Promise.all([
            provider.onApplicationBootstrap(),
            users.init(),
            tokens.init()
        ])

        userId = (await users.createUser()).id
        await tokens.addToken(userId, 'fcm', DUMMY_TOKEN, 'x-chess-ios/35 (iPhone16,2; iOS 17.0.2) 5G')

    })

    after(async function(){

        await new Promise(resolve => setTimeout(resolve, 1000))

        await tokens.db.delete(DbNotificationToken, { value: DUMMY_TOKEN })

        await Promise.all([
            provider.onApplicationShutdown(),
            msgprovider.onApplicationShutdown(),
            users.destroy(),
            tokens.destroy()
        ])

    })

    it('Check if there is an assigned token for user: should be', async function(){

        const tkns = await tokens.getUserTokens([userId], 'fcm')

        expect(tkns.length).above(0)

    })

    it('Send notification: should succeed', async function(){

        await dispatcher.dispatchNotification({
            recipients: [userId],
            scheduleAs: 'immediate',
            iat: Date.now(),
            title: 'X-Chess Notification',
            body: 'Successfully delivered'
        })

        //TODO: Check if the notification was delivered

    })

})