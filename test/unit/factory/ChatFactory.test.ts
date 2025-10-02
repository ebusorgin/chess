import 'mocha'
import { expect } from 'chai'
import { ChatFactory } from '../../../src/providers/factory/Chat.factory'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { CHAT_INSTANCES_PER_PAGE_REQUEST } from '../../../src/constants/Chat.constants'

describe('ChatFactory unit testing', () => {

    const factory = new ChatFactory()
    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await factory.init()
        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

    })

    after(async function(){

        await factory.destroy()

        for(let uid of [u1, u2]) await users.deleteUser(uid)

        await users.destroy()

    })

    let roomId: number

    it('Create chat room by a user: should succeed', async function(){

        const room = await factory.createChatRoom(u1)
        expect(room.createdBy).eq(u1)
        expect(room.createdAt).above(0).and.lte(Date.now())
        expect(room.updatedAt).above(0).and.lte(Date.now())

        roomId = room.id

        const createdRoom = await factory.getRoomById(room.id)
        
        expect(createdRoom).not.undefined

    })

    it('Detect whether users have a common room: should be false yet', async function(){

        const haveCommonRooms = await factory.haveCommonRooms([u1, u2])
        expect(haveCommonRooms).false

    })

    it('Count total chatrooms for both users: should be none yet', async function(){

        const count1 = await factory.countChatRooms(u1, false)
        expect(count1).eq(0)

        const count2 = await factory.countChatRooms(u2, false)
        expect(count2).eq(0)

    })

    it('Join chat room by both users: should succeed', async function(){

        if(!roomId) this.skip()

        await factory.joinChatRoom(roomId, u1)
        await factory.joinChatRoom(roomId, u2)

        const rooms_u1 = await factory.getRooms(u1)
        expect(rooms_u1.length).eq(1)

        const room = rooms_u1[0]

        expect(room.createdBy).eq(u1)

        const rooms_u2 = await factory.getRooms(u2)
        expect(rooms_u2.length).eq(1)

    })

    it('Count total chatrooms for both users: should be 1 for both when using withEmptyRooms', async function(){

        const count1 = await factory.countChatRooms(u1, true)
        expect(count1).eq(1)

        const count2 = await factory.countChatRooms(u2, true)
        expect(count2).eq(1)

    })

    it('Count total chatrooms for both users: should be 0 for both when filtering out empty rooms', async function(){

        const count1 = await factory.countChatRooms(u1, false)
        expect(count1).eq(0)

        const count2 = await factory.countChatRooms(u2, false)
        expect(count2).eq(0)

    })

    it('List room members: should include all joined users', async function(){

        if(!roomId) this.skip()

        const members = await factory.getRoomMembers(roomId)

        expect(members.length).eq(2)
        expect(members.find(m => m.userId == u1)).not.undefined
        expect(members.find(m => m.userId == u2)).not.undefined

    })

    it('Detect whether users have a common room: should be true', async function(){

        const haveCommonRooms = await factory.haveCommonRooms([u1, u2])
        expect(haveCommonRooms).true

    })

    it('Get common room ID for users: should succeed & return last created room ID', async function(){

        const room = await factory.getCommonRoomId([u1, u2])
        expect(room).not.undefined
        expect(room).eq(roomId)
        
    })

    it('List messages: should be none for both users yet', async function(){

        if(!roomId) this.skip()

        const msgs = await factory.getMessages(roomId, u1)
        expect(msgs.length).eq(0)

    })

    it('Send message: should succeed', async function(){

        await factory.sendMessage(roomId, u1, 'Hello, World!')

    })

    it('List messages by both users: should include latest message', async function(){

        if(!roomId) this.skip()

        const msgs_u1 = await factory.getMessages(roomId, u1)
        expect(msgs_u1.length).eq(1)
        expect(msgs_u1.find(msg => msg.content == 'Hello, World!')).not.undefined

        const msgs_u2 = await factory.getMessages(roomId, u2)
        expect(msgs_u2.length).eq(1)
        expect(msgs_u2.find(msg => msg.content == 'Hello, World!')).not.undefined

        const msg = msgs_u2[0]
        expect(msg.chatId).eq(roomId)
        expect(msg.from).eq(u1)

    })

    it('Count total unseen messages counter for both users: should be 1 for u2', async function(){

        const total_u1 = await factory.countTotalUnseen(u1)

        expect(total_u1).eq(0)

        const total_u2 = await factory.countTotalUnseen(u2)

        expect(total_u2).eq(1)

    })

    it('List chat rooms including unseen messages and last message contents: should succeeed & match expected structure', async function(){

        if(!roomId) this.skip()

        const rooms_u1 = await factory.getRoomsWithLastMessages(u1, true, CHAT_INSTANCES_PER_PAGE_REQUEST)

        expect(rooms_u1.length).eq(1)

        const room_u1 = rooms_u1[0]

        expect(room_u1.unseen).eq(0)

        const rooms_u2 = await factory.getRoomsWithLastMessages(u2, true, CHAT_INSTANCES_PER_PAGE_REQUEST)

        expect(rooms_u2.length).eq(1)

        const room_u2 = rooms_u2[0]

        expect(room_u2.unseen).eq(1)

        const rooms_u2_nextpage = await factory.getRoomsWithLastMessages(u2, true, CHAT_INSTANCES_PER_PAGE_REQUEST, 1)

        expect(rooms_u2_nextpage.length).eq(0)

    })

    it('Update last seen message ID: should update unseen counter in getRoomsWithLastMessages', async function(){

        if(!roomId) this.skip()

        const [msg] = await factory.getMessages(roomId, u2)

        await factory.updateChatroomLastSeenMessageId(roomId, u2, msg.id)

        const rooms = await factory.getRoomsWithLastMessages(u2, true, CHAT_INSTANCES_PER_PAGE_REQUEST)

        expect(rooms.length).eq(1)

        const room = rooms[0]

        expect(room.unseen).eq(0)

    })

    it('Send another message & list rooms with last messages: should appear as last message in according room', async function(){

        if(!roomId) this.skip()

        const msg = await factory.sendMessage(roomId, u1, 'Hello again!')
        expect(msg).not.undefined
        expect(msg.content).eq('Hello again!')

        const rooms = await factory.getRoomsWithLastMessages(u2, true, CHAT_INSTANCES_PER_PAGE_REQUEST)

        expect(rooms.length).eq(1)
            
        const room = rooms[0]

        expect(room.lastMessage).not.undefined
        expect(room.lastMessage!.content).eq('Hello again!')
        expect(room.unseen).eq(1)

    })

    it('Delete chat history: should succeed & empty all chat messages for all members', async function(){

        if(!roomId) this.skip()

        await factory.clearChatHistory(u1, roomId)

        const msgs_u1 = await factory.getMessages(roomId, u1)
        expect(msgs_u1.length).eq(0)

        const [room_u1] = await factory.getRoomsWithLastMessages(u1, true, CHAT_INSTANCES_PER_PAGE_REQUEST)
        expect(room_u1).not.undefined
        expect(room_u1.lastMessage).undefined

        const msgs_u2 = await factory.getMessages(roomId, u2)
        expect(msgs_u2.length).eq(0)

        const [room_u2] = await factory.getRoomsWithLastMessages(u2, true, CHAT_INSTANCES_PER_PAGE_REQUEST)
        expect(room_u2).not.undefined
        expect(room_u2.lastMessage).undefined

    })

    it('List rooms with deleted history: should still exist even when requesting without empty rooms', async function(){

        const list = await factory.getRoomsWithLastMessages(u1, true, CHAT_INSTANCES_PER_PAGE_REQUEST)

        expect(list.find(room => room.id)).not.undefined

    })
    it('joinChatRoom correctly detects existing member via roomId', async () => {
        const room = await factory.createChatRoom(u2)
        const first = await factory.joinChatRoom(room.id, u2)

        const second = await factory.joinChatRoom(room.id, u2)

        expect(second.id).eq(first.id)
        expect(second.roomId).eq(room.id)
        expect(second.userId).eq(u2)

        const members = await factory.getRoomMembers(room.id)
        expect(members.length).eq(1)
    })
    it('Both users should be added once each to the chat room', async () => {
        const room = await factory.createChatRoom(u1)


        const member1 = await factory.joinChatRoom(room.id, u1)
        const member2 = await factory.joinChatRoom(room.id, u2)


        const again1 = await factory.joinChatRoom(room.id, u1)
        const again2 = await factory.joinChatRoom(room.id, u2)

        expect(again1.id).eq(member1.id)
        expect(again2.id).eq(member2.id)


        const members = await factory.getRoomMembers(room.id)

        expect(members.length).eq(2)

        const userIds = members.map(m => m.userId).sort()
        expect(userIds).deep.eq([u1, u2].sort())
    })
    it('Both users should be added once each to the chat room and can send messages', async () => {
        const room = await factory.createChatRoom(u1)

        const member1 = await factory.joinChatRoom(room.id, u1)
        const member2 = await factory.joinChatRoom(room.id, u2)

        const again1 = await factory.joinChatRoom(room.id, u1)
        const again2 = await factory.joinChatRoom(room.id, u2)

        expect(again1.id).eq(member1.id)
        expect(again2.id).eq(member2.id)

        const members = await factory.getRoomMembers(room.id)

        expect(members.length).eq(2)
        const userIds = members.map(m => m.userId).sort()
        expect(userIds).deep.eq([u1, u2].sort())

        const msg1 = await factory.sendMessage(room.id, u1, 'Hi from u1')
        expect(msg1.from).eq(u1)
        expect(msg1.content).eq('Hi from u1')

        const msg2 = await factory.sendMessage(room.id, u2, 'Hello from u2')
        expect(msg2.from).eq(u2)
        expect(msg2.content).eq('Hello from u2')

        const messages_u1 = await factory.getMessages(room.id, u1)
        expect(messages_u1.length).eq(2)
        expect(messages_u1.map(m => m.content)).to.include.members(['Hi from u1', 'Hello from u2'])

        const messages_u2 = await factory.getMessages(room.id, u2)
        expect(messages_u2.length).eq(2)
        expect(messages_u2.map(m => m.content)).to.include.members(['Hi from u1', 'Hello from u2'])
    })




})