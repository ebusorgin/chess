import 'mocha'
import { FriendshipsFactory } from '../../../src/providers/factory/Friendships.factory'
import { expect } from 'chai'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { ProfilesFactory } from '../../../src/providers/factory/Profiles.factory'

describe('FriendshipsFactory unit tests', () => {

    const factory = new FriendshipsFactory()

    const users = new UsersFactory()
    const profiles = new ProfilesFactory()

    let u1: number, u2: number

    before(async function(){

        await users.init()
        await profiles.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        // warm up profiles
        await profiles.getUserProfile(u1)
        await profiles.getUserProfile(u2)

        await factory.init()

    })

    after(async function(){

        await profiles.deleteProfile(u1)
        await profiles.deleteProfile(u2)

        await factory.destroy()
        await profiles.destroy()
        await users.destroy()

    })

    describe('Friend requests & approvals', () => {

        it('Check whether profiles are friends: should not be', async function(){

            const isFriendOf = await factory.isFriendOf(u1, u2)
            expect(isFriendOf).eq(false)

        })

        it('Get total friends of profile: should be zero now', async function(){

            const total = await factory.getTotalFriends(u1)
            expect(total).eq(0)

        })

        it('Send friend request: should succeed', async function(){

            await factory.sendRequest(u1, u2)

        })

        it('Check pending requests list: should exist there', async function(){

            const pending = await factory.getPendingRequests(u1, 'out', 0, 1000)

            expect(pending.length).above(0)

            expect(pending.find(req => req.from == u1 && req.to == u2)).not.undefined

            const pendingRecv = await factory.getPendingRequests(u2, 'in', 0, 1000)

            expect(pendingRecv.find(req => req.from == u1 && req.to == u2)).not.undefined

        })

        it('Check whether users pair have pending request for them: should exist', async function(){

            expect(await factory.hasPendingRequest(u1, u2)).eq('out')
            expect(await factory.hasPendingRequest(u2, u1)).eq('in')

        })

        it('Send another request while pending: should error', async function(){

            try {

                await factory.sendRequest(u1, u2)

            } catch(ex) {

                expect((ex as Error).message).contain('already sent')

            }

        })

        it('Get total friends of profile: should be still zero now', async function(){

            const total = await factory.getTotalFriends(u1)
            expect(total).eq(0)

        })

        it('Approve incoming friend request: should succeed', async function(){

            const result = await factory.approveRequest(u2, u1)
            expect(result.userId).eq(u2)
            expect(result.with).eq(u1)
            expect(result.createdAt).above(0)

        })

        it('Get total friends of profile: should update', async function(){

            const total = await factory.getTotalFriends(u1)
            expect(total).eq(1)

        })

        it('Send another request while already having friendship: should error', async function(){

            try {

                await factory.sendRequest(u1, u2)

            } catch(ex) {

                expect((ex as Error).message).contain('Already befriended')

            }

        })

        it('Get friends lists by both players: should be recorded', async function(){

            const list1 = await factory.getFriendshipsList(u1, 0, 1000)

            expect(list1.find($ => $.userId == u2 || $.with == u2)).not.undefined

            const list2 = await factory.getFriendshipsList(u2, 0, 1000)

            expect(list2.find($ => $.userId == u1 || $.with == u1)).not.undefined

        })

        it('Delete from friends: should succeed', async function(){

            await factory.deleteFromFriends(u1, u2)

        })

        it('Re-send friendship request & deny by sender: should succeed', async function(){

            await factory.sendRequest(u1, u2)
            const rejectionType = await factory.rejectRequest(u2, u1)

            expect(rejectionType).eq('out')

        })

        it('Re-send friendship request & deny by other player: should succeed', async function(){

            await factory.sendRequest(u1, u2)
            const rejectionType = await factory.rejectRequest(u1, u2)
            expect(rejectionType).eq('in')

        })

    })

})