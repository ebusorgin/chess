process.argv.push('name=test')

import 'mocha'
import { expect } from 'chai'
import { GameFlowHandlersProvider } from '../../../src/providers/GameFlowHandlers.provider'
import { GameMessagingProvider } from '../../../src/providers/GameMessaging.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { consumeEventQueue } from '../helpers/EventConsumers'
import { GameChatMessageEventType } from '../../../src/types/events/event_types/GameChatMessage.event'
import { GameClockHandlersProvider } from '../../../src/providers/GameClockHandlers.provider'
import { ScheduledTasksManager } from '../../../src/providers/misc/ScheduledTasks.provider'
import { PrivateGameHandlersProvider } from '../../../src/providers/PrivateGames.provider'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'
import { PaywallProvider } from '../../../src/providers/Paywall.provider'
import { ChatMessageEventType } from '../../../src/types/events/event_types/ChatMessage.event'
import { CHAT_INSTANCES_PER_PAGE_REQUEST } from '../../../src/constants/Chat.constants'

describe('GameMessagingProvider integration testing', () => {

    const games = new GameFlowHandlersProvider(),
        users = new UsersFactory(),
        profiles = new ProfileDataProvider(),
        pw = new PaywallProvider(),
        messaging = new GameMessagingProvider(games, profiles, pw)

    let u1: number, u2: number

    before(async function(){

        process.env.DISABLE_CHAT_PAYWALL='1'

        await Promise.all([
            users.init(),
            games.onApplicationBootstrap(),
            messaging.onApplicationBootstrap(),
            profiles.onApplicationBootstrap(),
            pw.onApplicationBootstrap()
        ])

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

    })

    after(async function(){

        delete process.env.DISABLE_CHAT_PAYWALL

        await users.deleteUser(u1)
        await users.deleteUser(u2)

        await Promise.all([
            games.onApplicationShutdown(),
            messaging.onApplicationShutdown(),
            pw.onApplicationShutdown(),
            profiles.onApplicationShutdown(),
            users.destroy()
        ])

    })

    describe('In-game messaging', () => {

        const stm = new ScheduledTasksManager(),
            clocks = new GameClockHandlersProvider(games, stm),
            pg = new PrivateGameHandlersProvider(games, clocks, profiles)

        let gameId: number

        before('Create game & join it by players', async function(){

            await Promise.all([
                clocks.onApplicationBootstrap(),
                pg.onApplicationBootstrap()
            ])

            const game = await games.createGame('private', 0)
            await games.joinGame(game.id, u1, 'w')
            await games.joinGame(game.id, u2, 'b')

            gameId = game.id

        })

        after(async function(){

            if(gameId) await games.resign(gameId, u1)

            await Promise.all([
                clocks.onApplicationShutdown(),
                pg.onApplicationShutdown()
            ])

        })

        it('Send emoji message to participated game: should be delivered to both players as game_message event', async function(){

            await messaging.sendEmoji(gameId, u1, 'emoji:rofl')

            const [events1, events2] = await Promise.all([
                consumeEventQueue(u1),
                consumeEventQueue(u2)
            ])

            for(let events of [events1, events2]){
                const e = events.find(e => e.type == 'game_message')! as GameChatMessageEventType
                expect(e).not.undefined
                expect(e.data.gameId).eq(gameId)
                expect(e.data.from).eq(u1)
                expect(e.data.type).eq('emoji:rofl')
                expect(e.data.iat).above(0).and.lte(Date.now())
            }

        })

    })

    describe('Chat rooms', () => {

        let roomId: number

        it('Create chat room between two users: should succeed and return both as room members', async function(){

            const { room, members } = await messaging.createChat(u1, u2)
            expect(room).not.undefined
            expect(room.createdBy).eq(u1)
            expect(room.id).above(0)
            expect(room.createdAt).above(0).and.lte(Date.now())

            expect(members.length).eq(2)
            expect(members.find(m => m.userId == u1)).not.undefined
            expect(members.find(m => m.userId == u2)).not.undefined

            roomId = room.id

        })

        it('List chat rooms by both users: should not include any rooms as no messages are sent to a new room yet', async function(){

            const r1 = await messaging.listChatRooms(u1, false, CHAT_INSTANCES_PER_PAGE_REQUEST),
                r2 = await messaging.listChatRooms(u2, false, CHAT_INSTANCES_PER_PAGE_REQUEST)

            expect(r1.rooms.length).eq(0)
            expect(r2.rooms.length).eq(0)

        })

        it('Send chat message by one of the users: should succeed & deliver chat_message event to both users', async function(){

            if(!roomId) this.skip()

            await messaging.sendMessage(u1, roomId, 'Hello, World!')

            const events = await Promise.all([
                consumeEventQueue(u1),
                consumeEventQueue(u2)
            ])

            for(let elist of events) {

                const e = elist.find(ev => ev.type == 'chat_message')! as ChatMessageEventType

                expect(e).not.undefined

                expect(e.data.chatId).eq(roomId)
                expect(e.data.from).eq(u1)
                expect(e.data.content).eq('Hello, World!')

            }

        })

        it('List chat rooms: should succeed & include created room with other members data and unseen messages', async function(){

            const {rooms, total} = await messaging.listChatRooms(u2, false, CHAT_INSTANCES_PER_PAGE_REQUEST)

            expect(rooms.length).eq(1)
            expect(total).eq(1)

            const room = rooms[0]

            expect(room).not.undefined

            expect(room.lastMessage).not.undefined
            expect(room.lastMessage!.id).above(0)
            expect(room.lastMessage!.content).eq('Hello, World!')
            
            expect(room.unseen).eq(1)

            expect(room.members.length).eq(1)

            const othermember = room.members[0]
            expect(othermember.userId).eq(u1)
            expect(othermember.profile).not.undefined
            expect(othermember.profile.userId).eq(u1)

        })

        it('Get chat history: should list all messages and update last seen message ID for viewer', async function(){

            const history = await messaging.getChatHistory(u2, roomId)
            expect(history.length).eq(1)
            const msg = history[0]
            expect(msg.content).eq('Hello, World!')

            const { rooms } = await messaging.listChatRooms(u2, false, CHAT_INSTANCES_PER_PAGE_REQUEST),
                [room] = rooms

            expect(room.unseen).eq(0)
            expect(room.lastMessage!.content).eq('Hello, World!')

            const nextpage = await messaging.listChatRooms(u2, false, CHAT_INSTANCES_PER_PAGE_REQUEST, 1)
            expect(nextpage.rooms.length).eq(0)

        })

        it('Send another message & get chat history again: should count only last message as unseen', async function(){

            await messaging.sendMessage(u1, roomId, 'Hello, World! 2')

            const { rooms } = await messaging.listChatRooms(u2, false, CHAT_INSTANCES_PER_PAGE_REQUEST),
                [room] = rooms

            expect(room.unseen).eq(1)

            const history = await messaging.getChatHistory(u2, roomId)
            expect(history.length).eq(2)

        })

    })

})