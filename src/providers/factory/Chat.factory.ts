import { DbChatMember, DbChatMessage, DbChatRoom } from "../../model/db/Chat.dbmodel";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { AccessDeniedError } from "../../types/errors/Access.errors";
import { validateSafeSQLParam } from "../../model/helpers/Validators";
import { CHAT_CREATE_ROOMS_LIMIT_PER_PERIOD, CHAT_CREATE_ROOMS_LIMITATION_PERIOD, CHAT_INSTANCES_PER_PAGE_REQUEST, CHAT_MESSAGE_MAX_CHARLEN, CHAT_MESSAGES_PER_PAGE_REQUEST } from "../../constants/Chat.constants";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { In, LessThan, MoreThanOrEqual } from "typeorm";
import { RequestLimitError } from "../../types/errors/RequestLimit.errors";


export class ChatFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbChatRoom, DbChatMember, DbChatMessage])
    }

    private async checkRoomCreationLimit(userId: number) {

        const periodStart = Date.now() - CHAT_CREATE_ROOMS_LIMITATION_PERIOD

        const roomsCreated = await this.db.count(DbChatRoom, { where: {
            createdBy: userId,
            createdAt: MoreThanOrEqual(periodStart),
        }, order: { createdAt: 'DESC' }})

        if(roomsCreated >= CHAT_CREATE_ROOMS_LIMIT_PER_PERIOD) {
            const lastRoom = await this.db.getOne(DbChatRoom, { where: {
                createdBy: userId,
                createdAt: MoreThanOrEqual(periodStart)
            }, order: { createdAt: 'ASC' }})
            throw new RequestLimitError(
                'User #'+userId+' has reached the limit of chat rooms creation',
                lastRoom ? (
                    lastRoom.createdAt + CHAT_CREATE_ROOMS_LIMITATION_PERIOD - Date.now()
                ) : CHAT_CREATE_ROOMS_LIMITATION_PERIOD
            )
        }

    }

    async createChatRoom(createdBy: number) {

        await this.checkRoomCreationLimit(createdBy)

        const room = new DbChatRoom()
        room.createdBy = createdBy
        room.createdAt = Date.now()
        room.updatedAt = Date.now()

        return await this.db.save(DbChatRoom, room)

    }

    async joinChatRoom(id: number, userId: number) {

        const existing = await this.db.getOne(DbChatMember, { where: { roomId: id, userId } })
        if(existing) return existing

        const member = new DbChatMember()
        member.roomId = id
        member.userId = userId
        member.joinedAt = Date.now()
        
        return await this.db.save(DbChatMember, member)

    }

    async getRoomById(id: number) {

        return await this.db.getOne(DbChatRoom, { where: { id }})

    }

    async getRooms(userId: number): Promise<DbChatRoom[]> {

        return (await 
            this.db.connection.createQueryBuilder()
            .select('cr.*')
            .from(DbChatRoom, 'cr')
            .leftJoin(DbChatMember, 'cm', 'cm."roomId" = cr.id')
            .where('cm."userId" = :userId', { userId })
            .groupBy('cr.id')
            .orderBy('cr."updatedAt"', 'DESC')
            .getRawMany() as { [prop in keyof DbChatRoom]: string }[]
        ).map(cm => ({
            id: +cm.id,
            createdBy: +cm.createdBy,
            createdAt: +cm.createdAt,
            updatedAt: +cm.updatedAt
        }))

    }

    async getRoomMembers(chatId: number) {

        return await this.db.getMany(DbChatMember, { where: { roomId: chatId }})

    }

    async getRoomsMembers(chatIds: number[]) {

        return await this.db.getMany(DbChatMember, { where: { roomId: In(chatIds)}})
        
    }

    private async getUserRoomMembership(chatId: number, userId: number) {

        const member = await this.db.getOne(DbChatMember, { where: { roomId: chatId, userId }})
        if(!member) throw new AccessDeniedError(
            'User #'+userId+' is not a participant of chatroom #'+chatId
        )

        return member

    }

    async getMessages(
        chatId: number,
        userId: number,
        params: { limit: number, page: number, after?: number, before?: number } = {
            page: 0, limit: CHAT_MESSAGES_PER_PAGE_REQUEST
        }
    ) {

        await this.getUserRoomMembership(chatId, userId)

        const result = (
            await this.db.getMany(DbChatMessage, {
                where: {
                    chatId,
                    ...(params.after ? { id: MoreThanOrEqual(params.after) } : {}),
                    ...(params.before ? { id: LessThan(params.before) } : {})
                },
                order: { id: params.after ? 'ASC' : 'DESC' },
                skip: params.page * CHAT_MESSAGES_PER_PAGE_REQUEST,
                take: params.limit || CHAT_MESSAGES_PER_PAGE_REQUEST
            })
        )
        return params.after ? result.reverse() : result
        
    }

    async sendMessage(chatId: number, userId: number, content: string) {

        content = content.trim().replace(/[\r\n]+/g, " ");

        if(!validateSafeSQLParam(content))
            throw new InvalidParameterError('Invalid characters detected in message')

        if(content.length > CHAT_MESSAGE_MAX_CHARLEN)
            throw new InvalidParameterError('Chat message length exceeds maximum allowed: '+CHAT_MESSAGE_MAX_CHARLEN)

        if(content.length === 0 )
            throw new InvalidParameterError('Chat message empty: '+CHAT_MESSAGE_MAX_CHARLEN)


        const member = await this.getUserRoomMembership(chatId, userId)

        let message = new DbChatMessage()
        message.chatId = chatId
        message.from = userId
        message.content = content;
        message.iat = Date.now()

        message = await this.db.save(DbChatMessage, message)

        member.lastSeenMessageId = message.id
        
        await Promise.all([
            this.db.save(DbChatMember, member),
            this.db.updateMany(DbChatRoom, { updatedAt: message.iat }, { id: chatId })
        ])
        
        return message

    }

    async updateChatroomLastSeenMessageId(chatId: number, userId: number, lastSeenMessageId: number) {

        const member = await this.getUserRoomMembership(chatId, userId)

        if(member.lastSeenMessageId <  lastSeenMessageId) {
            member.lastSeenMessageId = lastSeenMessageId
            await this.db.save(DbChatMember, member)
            return true
        } else return false

    }

    async getRoomsWithLastMessages(
        userId: number,
        withEmptyRooms: boolean,
        limit: number,
        page: number = 0
    ) : Promise<(
        DbChatRoom &
        { lastMessage: DbChatMessage | undefined, unseen: number }
    )[]> {

        const query = this.db.connection.createQueryBuilder()
            .select('cr.*')
            .addSelect('COUNT(CASE WHEN "cmsg"."id" > cm."lastSeenMessageId" THEN 1 END) AS unseen')
            .addSelect('COUNT(cmsg.id) AS total_msg')
            .addSelect('MAX(cm."lastSeenMessageId") AS lastseen_id')
            .addSelect('MAX(cmsg.id) AS lastmsg_id')
            .from(DbChatRoom, 'cr')
            .leftJoin(DbChatMember, 'cm', 'cm."roomId" = cr.id')
            .leftJoin(DbChatMessage, 'cmsg', 'cmsg."chatId" = cr.id')
            .where('cm."userId" = :userId AND cm.blocked = 0', { userId })
            .andWhere(withEmptyRooms ? '1=1' : '((cmsg.id IS NOT NULL) OR (cm."lastSeenMessageId" > 0))')
            .groupBy('cr.id')
            .orderBy('lastmsg_id', 'DESC')
            .limit(limit)
            .offset(limit * page)

        const roomsWithUnseen : (DbChatRoom & { unseen: number })[] = (
            await query.getRawMany() as {[prop in (keyof DbChatRoom | 'unseen' | 'total_msg' | 'lastseen_id')]: string }[]
        ).map(cr => ({
            id: +cr.id,
            createdBy: +cr.createdBy,
            createdAt: +cr.createdAt,
            updatedAt: +cr.updatedAt,
            unseen: +cr.unseen,
            total_msg: +cr.total_msg,
            lastseen_id: +cr.lastseen_id
        }))

        let lastMessages : DbChatMessage[] = []

        if(roomsWithUnseen.length) {

            const lastMessageIds = (
                await this.db.connection.createQueryBuilder()
                    .select('MAX(cm.id) AS id, "chatId"')
                    .from(DbChatMessage, 'cm')
                    .where(`cm."chatId" IN (${
                        roomsWithUnseen.map(room => room.id)
                    })`)
                    .groupBy('cm."chatId"')
                    .getRawMany() as { id: string }[]
            ).map(lm => +lm.id)

            lastMessages = await this.db.getMany(DbChatMessage, { where: { id: In(lastMessageIds) }})

        }

        return roomsWithUnseen.map(room => {
            const lastMessage = lastMessages.find(lm => lm.chatId == room.id)
            return { ...room, lastMessage }
        })

    }

    async countTotalUnseen(userId: number){

        return +(
            await this.db.connection.createQueryBuilder()
            .select('COUNT(CASE WHEN "cmsg"."id" > cm."lastSeenMessageId" THEN 1 END) AS unseen')
            .from(DbChatRoom, 'cr')
            .leftJoin(DbChatMember, 'cm', 'cm."roomId" = cr.id')
            .leftJoin(DbChatMessage, 'cmsg', 'cmsg."chatId" = cr.id')
            .where('cm."userId" = :userId AND cm.blocked = 0', { userId })
            .getRawOne() as { unseen: string }
        ).unseen

    }

    async countChatRooms(userId: number, withEmtpy: boolean){

        let query = this.db.connection.createQueryBuilder()
            .select('COUNT(DISTINCT cr.id) AS count')
            .from(DbChatRoom, 'cr')
            .leftJoin(DbChatMember, 'cm', 'cm."roomId" = cr.id')
            .where('cm."userId" = :userId AND cm.blocked = 0', { userId })

        if(!withEmtpy) {
            query = query.innerJoin(DbChatMessage, 'cmsg', 'cmsg."chatId" = cr.id')
                .andWhere('((cmsg.id IS NOT NULL) OR (cm."lastSeenMessageId" > 0))')
        }
            
        return +(
            await query.getRawOne() as { count: string }
        ).count
        
    }

    async haveCommonRooms(userIds: [user1: number, user2: number]) {

        const [user1, user2] = userIds

        const count = await this.db.connection.createQueryBuilder()
            .select()
            .from(DbChatMember, 'cm1')
            .leftJoin(DbChatMember, 'cm2', 'cm2."roomId" = cm1."roomId"')
            .where('cm1."userId" = :user1', { user1 })
            .andWhere('cm2."userId" = :user2', { user2 })
            .getCount()

        return count >= 1

    }

    async getCommonRoomId(userIds: [userId: number, user2: number]): Promise<number | undefined> {

        const [user1, user2] = userIds

        const rooms = await this.db.connection.createQueryBuilder()
            .select('cm1."roomId" AS room_id')
            .from(DbChatMember, 'cm1')
            .leftJoin(DbChatMember, 'cm2', 'cm2."roomId" = cm1."roomId"')
            .where('cm1."userId" = :user1', { user1 })
            .andWhere('cm2."userId" = :user2', { user2 })
            .limit(1)
            .getRawMany() as { room_id: string }[]

        return rooms.length ? +rooms[0].room_id : undefined

    }

    async setChatBlock(userId: number, chatId: number) {

        const member = await this.getUserRoomMembership(chatId, userId)

        member.blocked = true
        return await this.db.save(DbChatMember, member)
        
    }

    async clearChatHistory(userId: number, chatId: number) {

        const allmembers = await this.getRoomMembers(chatId),
            member = allmembers.find(m => m.userId == userId)

        if(!member) throw new AccessDeniedError(
            'User #'+userId+' is not a participant of chatroom #'+chatId
        )

        await Promise.all([
            this.db.delete(DbChatMessage, { chatId })
        ])

        return allmembers

    }

}