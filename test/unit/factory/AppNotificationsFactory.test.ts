import 'mocha'
import { expect } from 'chai'
import { AppNotificationsFactory } from '../../../src/providers/factory/AppNotifications.factory'
import { IFriendRequestNotification } from '../../../src/types/model/notifications/FriendRequestNotification.model'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('AppNotificationsFactory unit testing', () => {

    const factory = new AppNotificationsFactory()

    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        await factory.init()

    })

    after(async function(){

        await factory.destroy()

        await users.destroy()

    })

    it('Get notifications history of a user: should succeed & return empty list', async function(){

        const list = await factory.getNotifications(u1)

        expect(list.length).eq(0)

    })

    it('Store notification: should succeed & be obtained when requested again', async function(){

        await factory.storeNotification<IFriendRequestNotification>(u1, {
            type: 'friend_request',
            subject_id: u2,
            data: {
                accepted: false,
                rejected: false,
                from: {
                    displayName: u2.toString(),
                    country: 'US',
                    avatar: '',
                    userId: u2,
                    bio: '',
                    hidden: false
                }
            },
            iat: Date.now()
        })

        const list = await factory.getNotifications(u1)
        expect(list.length).eq(1)

        const n = list[0]

        expect(n).not.undefined
        expect(n.type).eq('friend_request')
        expect(n.subject_id).eq(u2)
        expect(n.userId).eq(u1)
        expect(n.iat).gte(0).and.lte(Date.now())

        const friend_request : IFriendRequestNotification = factory
            .tranformToAppNotification<IFriendRequestNotification>(n).data

        expect(friend_request).not.undefined
        expect(friend_request.accepted).eq(false)
        expect(friend_request.rejected).eq(false)
        expect(friend_request.from.userId).eq(u2)


    })

    it('Update notification data: should succeed & mutate currently listed notification', async function(){

        await factory.updateNotifications<IFriendRequestNotification>(
            u1, 'friend_request', u2, {
                accepted: false,
                rejected: true,
                from: {
                    displayName: u2.toString(),
                    country: 'US',
                    avatar: '',
                    userId: u2,
                    bio: '',
                    hidden: false
                }
            }
        )

        const list = await factory.getNotifications(u1)
        expect(list.length).eq(1)

        const n = list[0]

        expect(n).not.undefined
        expect(n.type).eq('friend_request')
        expect(n.subject_id).eq(u2)
        expect(n.userId).eq(u1)
        expect(n.iat).gte(0).and.lte(Date.now())

        const friend_request : IFriendRequestNotification = factory
            .tranformToAppNotification<IFriendRequestNotification>(n).data

        expect(friend_request).not.undefined
        expect(friend_request.accepted).eq(false)
        expect(friend_request.rejected).eq(true)
        expect(friend_request.from.userId).eq(u2)

    })

})