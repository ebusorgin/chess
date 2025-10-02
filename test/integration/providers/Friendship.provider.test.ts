import 'mocha'

import { expect } from 'chai'

import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import {ProfileDataProvider} from "../../../src/providers/ProfileData.provider";
import {FriendListProvider} from "../../../src/providers/FriendLists.provider";
import { consumeEventQueue } from '../helpers/EventConsumers';
import { AppNotificationEvent } from '../../../src/types/model/AppNotification.model';
import { IFriendRequestNotification } from '../../../src/types/model/notifications/FriendRequestNotification.model';
import { AppNotificationsProvider } from '../../../src/providers/AppNotifications.provider';
import {AlreadyExistsError} from "../../../src/types/errors/Idempotence.errors";


describe('FriendListProvider Integration Tests', () => {

    const users = new UsersFactory();
    const profiles = new ProfileDataProvider();
    const provider = new FriendListProvider(profiles);
    const notifications = new AppNotificationsProvider()


    let u1: number, u2: number, u3: number;

    before(async function(){

        await provider.onApplicationBootstrap()
        await users.init();
        await profiles.onApplicationBootstrap();
        await notifications.onApplicationBootstrap()


        u1 = (await users.createUser()).id;
        u2 = (await users.createUser()).id;
        u3 = (await users.createUser()).id;


    })

    after(async function(){

        await provider.onApplicationShutdown()
        await profiles.onApplicationShutdown()
        await notifications.onApplicationShutdown()
        await users.destroy()

    })

    describe('Friend Requests and Friendships', () => {

        it('Should send a friend request', async () => {


            await provider.sendFriendRequest(u1, u2);
            const status = await provider.getFriendshipStatus(u1, u2);

            expect(status.isFriend).to.be.false;
            expect(status.pendingRequest).to.equal('out');

            const recv_events = await consumeEventQueue(u2),
                friend_invite_event = recv_events.find(
                    e => e.type === 'notification' && e.data.type === 'friend_request'
                )! as AppNotificationEvent<IFriendRequestNotification>;

            expect(friend_invite_event).not.undefined
            expect(friend_invite_event.type).to.equal('notification')
            expect(friend_invite_event.data.type).to.equal('friend_request')
            expect(friend_invite_event.data.data.from.userId).to.equal(u1)

        });

        it('Should approve a friend request', async () => {
            await provider.approveFriendRequest(u2, u1);
            const status = await provider.getFriendshipStatus(u1, u2);

            expect(status.isFriend).to.be.true;
            expect(status.pendingRequest).to.equal('none');

            const recv_events = await consumeEventQueue(u1),
                friend_accepted_event = recv_events.find(
                    e => e.type === 'notification' && e.data.type === 'friend_accepted'
                )! as AppNotificationEvent<IFriendRequestNotification>;

            expect(friend_accepted_event).not.undefined
            expect(friend_accepted_event.type).to.equal('notification')
            expect(friend_accepted_event.data.type).to.equal('friend_accepted')
            expect(friend_accepted_event.data.data.from.userId).to.equal(u2)

        });

        it('Should reject a friend request', async () => {
            await provider.sendFriendRequest(u1, u3);
            await provider.rejectFriendRequest(u3, u1);
            const status = await provider.getFriendshipStatus(u1, u3);
            expect(status.isFriend).to.be.false;
            expect(status.pendingRequest).to.equal('none');
        });

        it('Should retrieve pending friend requests', async () => {
            await provider.sendFriendRequest(u1, u3);
            const requests = await provider.getPendingRequests(u3, 'in', 0, 10);
            expect(requests).to.be.an('array');
            expect(requests.length).to.be.greaterThan(0);
        });

        it('Should retrieve the friends list', async () => {
            const friends = await provider.getFriendsList(u1, 0, 10);
            expect(friends).to.be.an('array');
            expect(friends.length).to.be.greaterThan(0);
        });

        it('Should remove a friend', async () => {
            await provider.removeFriendship(u1, u2);
            const status = await provider.getFriendshipStatus(u1, u2);
            expect(status.isFriend).to.be.false;
        });

        it('Should get the total number of friends', async () => {
            const totalFriends = await provider.getTotalFriends(u1, 0);
            expect(totalFriends).to.be.a('number');
        });
        it('Should not allow sending a friend request to oneself', async () => {
            try {
                await provider.sendFriendRequest(u1, u1);
                const status = await provider.getFriendshipStatus(u1, u1);
                expect(status.isFriend).to.be.false;
            } catch (error) {
                console.log("ssssssssssssssssssssssss",error);

                const err = error as Error;
                expect(err.message).to.include('Cannot send friendship request to self');
            }
        });

        it('Should not allow sending duplicate friend requests', async () => {
            await provider.sendFriendRequest(u1, u2);
            try {
                await provider.sendFriendRequest(u1, u2);
            } catch (error) {

                const err = error as AlreadyExistsError;
                expect(err.message).to.include('Request already sent, awaiting approval');
            }
        });

        it('Should not approve a non-existing friend request', async () => {
            try {
                await provider.approveFriendRequest(u3, u1);
            } catch (error) {

                const err = error as Error;
                expect(err.message).to.include('No pending friend request found');
            }
        });

        it('Should not reject a non-existing friend request', async () => {
            try {
                await provider.rejectFriendRequest(u3, u1);
            } catch (error) {
                const err = error as Error;
                expect(err.message).to.include('No pending friend request found');
            }
        });

        it('Should not remove a non-friend', async () => {
            try {
                await provider.removeFriendship(u1, u3);
                await provider.removeFriendship(u1, u3);
                await provider.removeFriendship(u1, u1);
            } catch (error) {

                const err = error as Error;
                expect(err.message).to.include('Users are not friends');
            }
        });

        it('Should not send a friend request to an existing friend', async () => {
            await provider.sendFriendRequest(u3, u1);
            await provider.approveFriendRequest(u1, u3);
            try {
                await provider.sendFriendRequest(u1, u3);
            } catch (error) {

                const err = error as AlreadyExistsError;
                expect(err.message).to.include('Already befriended');
            }
        });
    })



})