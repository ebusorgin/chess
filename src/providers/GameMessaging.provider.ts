import { forwardRef, Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ChatFactory } from "./factory/Chat.factory";
import { EventQueueDispatcher } from "../modules/events/EventQueueDispatcher.module";
import { CacheQueueStorageAdapter } from "../modules/events/adapters/Cache.QueueStorageAdapter";
import { GameFlowHandlersProvider } from "./GameFlowHandlers.provider";
import { AccessDeniedError, AccessSettingsViolationError } from "../types/errors/Access.errors";
import { GameChatMessageEventType } from "../types/events/event_types/GameChatMessage.event";
import { randomUUID } from "crypto";
import { CHAT_MESSAGES_PER_PAGE_REQUEST, GAME_CHAT_MESSAGE_MAX_CHARLEN } from "../constants/Chat.constants";
import { InvalidParameterError } from "../types/errors/InvalidParameter.errors";
import { PaywallProvider } from "./Paywall.provider";
import { PaywallPermissionError } from "../types/model/Paywall.model";
import { RecordNotFoundError } from "../types/errors/Idempotence.errors";
import { ProfileDataProvider } from "./ProfileData.provider";
import { DbChatMember, DbChatMessage, DbChatRoom } from "../model/db/Chat.dbmodel";
import { IProfile } from "../types/model/Profile.model";
import { ChatMessageEventType } from "../types/events/event_types/ChatMessage.event";
import { CacheClient } from "../modules/CacheClient.module";
import { FriendshipsFactory } from "./factory/Friendships.factory";
import { DLM, DLMLockType } from "../modules/DistributedLock.module";
import { AppNotificationDispatcher } from "./NotificationScheduler.provider";
import { IScheduledTextNotification } from "../types/model/notifications/ScheduledNotification.model";
import { ServiceConfigurationProvider } from "./Configuration.provider";
import { AchievementsProgressDispatcher } from "./Achievements.provider";

const CHATROOMS_LIST_CACHE_TTL = 600; // 30 min

type RoomsListDTO = {
    members: {
        profile: IProfile;
        id: number;
        userId: number;
        joinedAt: number;
        lastSeenMessageId: number;
        blocked: boolean;
    }[];
    id: number;
    createdBy: number;
    createdAt: number;
    updatedAt: number;
    lastMessage: DbChatMessage | undefined;
    unseen: number;
    blocked: boolean;
}[]

@Injectable()
export class GameMessagingProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private chat: ChatFactory;
    private dispatcher: EventQueueDispatcher;
    private cache: CacheClient;
    private friends: FriendshipsFactory;
    private notification_dispatcher: AppNotificationDispatcher
    private awards: AchievementsProgressDispatcher

    constructor(
        private readonly games: GameFlowHandlersProvider,
        private readonly profiles: ProfileDataProvider,
        private readonly pw: PaywallProvider
    ){
        this.chat = new ChatFactory()
        this.dispatcher = new EventQueueDispatcher(new CacheQueueStorageAdapter())
        this.cache = new CacheClient()
        this.friends = new FriendshipsFactory()
        this.notification_dispatcher = new AppNotificationDispatcher()
        this.awards = new AchievementsProgressDispatcher()
        this.setupPaywall()
    }

    private setupPaywall(){

        this.pw.setup('create_chat', /^xc(hess)?_*/, async(userId) => {
            return { limited: true, retryIn: -1 }
        })

    }

    async onApplicationBootstrap() {
        await this.games.startupLock.acquire()
        try {
            await this.cache.connect()
            await this.friends.init()
            await this.chat.init()
            await this.dispatcher.init()
        } finally {
            this.games.startupLock.release()
        }
    }

    async onApplicationShutdown(signal?: string) {
        await this.games.shutdownLock.acquire()
        try {
            await this.cache.disconnect(false)
            await this.dispatcher.shutdown()
            await this.chat.destroy()
            await this.friends.destroy()
        } finally {
            this.games.shutdownLock.release()
        }
    }

    async sendEmoji(gameId: number, userId: number, emojiCode: string){

        if(emojiCode.length > GAME_CHAT_MESSAGE_MAX_CHARLEN)
            throw new InvalidParameterError(
                'Invalid in-game chat message: size exceeds limit of '+GAME_CHAT_MESSAGE_MAX_CHARLEN+' total characters'
            )

        const players = await this.games.getAllPlayers(gameId)
        if(!players.find(p => p.userId == userId)) throw new AccessDeniedError(
            'User #'+userId+' is not a player of game #'+gameId
        )

        await Promise.all(players.map(p => {

            const evt : GameChatMessageEventType = {
                id: randomUUID(),
                type: 'game_message',
                data: {
                    gameId, from: userId,
                    type: emojiCode, iat: Date.now()
                }
            }

            return this.dispatcher.dispatch(p.userId.toString(), [evt])

        }))

    }

    private async checkAllowedChatByPrivacySettings(targetUserId: number, fromUserId: number){
        const setting = await this.profiles.getProfileSetting(targetUserId, 'allowChat')
        if(!setting) return true;

        switch(setting.value) {

            case 'always': return true;
            case 'never': return false;
            case 'friends':
                const friends = await this.friends.isFriendOf(targetUserId, fromUserId)
                return friends;
            default: return true

        }

    }

    async createChat(userId: number, withUser: number) {

        if(!+process.env.DISABLE_CHAT_PAYWALL!) {

            const permit = await this.pw.hasAccess(userId.toString(), 'create_chat')
            if(permit.limited) throw new PaywallPermissionError(
                'User #'+userId+' is not allowed to create chat rooms with other users', permit.retryIn || -1
            )
            
        }

        const target = await this.profiles.getProfile(withUser)
        if(!target || target.hidden) throw new RecordNotFoundError(
            'User #'+withUser+' does not exist'
        )

        const lock = await DLM.acquire(['crooms:'+userId, 'crooms:'+withUser])

        try {

            const existing = await this.chat.getCommonRoomId([userId, withUser])

            const allowedBySettings = await this.checkAllowedChatByPrivacySettings(withUser, userId)

            if(!existing && !allowedBySettings) throw new AccessSettingsViolationError(
                'User #'+withUser+' does not allow creating chat conversations with them'
            )

            const room = existing ? (await this.chat.getRoomById(existing))! : await this.chat.createChatRoom(userId)

            const members = existing ? await this.chat.getRoomMembers(existing) :await Promise.all([
                this.chat.joinChatRoom(room.id, withUser),
                this.chat.joinChatRoom(room.id, userId)
            ]),
            profiles = await this.profiles.getProfilesByIds(members.map(m => m.userId)),
            withProfiles: (DbChatMember & {profile: IProfile})[] = members.map(member => {
                const profile = profiles.find(p => p.userId == member.userId )!
                return { ...member, profile }
            })

            if(!existing)
            await this.flushChatRoomsCacheFor([userId, withUser], false)

            return { room, members: withProfiles }

        } finally { await DLM.release(lock) }

    }

    async getChatRoom(userId: number, chatId: number) {
            
        const room = await this.chat.getRoomById(chatId)

        if(!room) throw new RecordNotFoundError(
            'Chatroom #'+chatId+' does not exist'
        )

        const members = await this.chat.getRoomMembers(chatId),
            memberIds = members.map(m => m.userId)

        if(!memberIds.includes(userId)) throw new AccessDeniedError(
            'User #'+userId+' is not a member of chatroom #'+chatId
        )

        const profiles = await this.profiles.getProfilesByIds(memberIds)

        const withProfiles = members.map(member => {
            const profile = profiles.find(p => p.userId == member.userId)!
            return { ...member, profile }
        })

        return { room, members: withProfiles }

    }

    private async flushChatRoomsCacheFor(userIds: number[], useLock: boolean) {

        const lock = useLock ? await DLM.acquire(userIds.map(uid => 'crooms:'+uid)) : undefined

        try {
            await this.cache.mdel(userIds.map(uid => 'crooms:'+uid))
        } finally { useLock && await DLM.release(lock!) }

    }

    private async getCachedChatRoomsData(userId: number, useLock: boolean) {

        let lock : DLMLockType | undefined = undefined

        if(useLock) { lock = await DLM.acquire(['crooms:'+userId]) }

        try {

            const cached = await this.cache.get<RoomsListDTO>('crooms:'+userId)
            return cached ? cached.sort((r1, r2) => r1.updatedAt < r2.updatedAt ? -1 : 1) : undefined

        } finally { if(lock) await DLM.release(lock) }

    }

    private async updateCachedChatRoomsData(userId: number, callback: (rooms: RoomsListDTO) => boolean) {

        const lock = await DLM.acquire(['crooms:'+userId])

        try {

            const rooms = await this.getCachedChatRoomsData(userId, false)

            if(rooms) {
                const updated = callback(rooms)
                if(updated) await this.cache.set('crooms:'+userId, rooms, CHATROOMS_LIST_CACHE_TTL)
            }

        } finally { await DLM.release(lock) }
        

    }

    async listChatRooms(
        userId: number,
        withEmpty: boolean,
        limit: number,
        page: number = 0
    ): Promise<{ rooms: RoomsListDTO, page: number, total: number }> {

        const total = await this.chat.countChatRooms(userId, withEmpty)

        const chatrooms = await this.chat.getRoomsWithLastMessages(userId, withEmpty, limit, page),
            members = await this.chat.getRoomsMembers(chatrooms.map(r => r.id)),
            memberIds = Array.from(new Set(members.map(m => m.userId))).filter(mid => mid != userId),
            profiles = await this.profiles.getProfilesByIds(memberIds, true)

        const rooms = chatrooms.map(r => {
            const blocked = !!members.find(m => m.roomId == r.id && m.blocked)
            const ms = members.filter(m => m.roomId == r.id)
                .map(m => {
                    const profile = profiles.find(p => p.userId == m.userId)
                    if(profile) return {...m, profile}
                    else return undefined
                }).filter(m => !!m)
            return {...r, members: ms, blocked, unseen: blocked ? 0 : r.unseen}
        }).filter(room => !room.members.find(m => m.profile.hidden))

        return { rooms, page, total }
        
    }

    async countTotalUnseen(userId: number){

        return await this.chat.countTotalUnseen(userId)

    }

    async sendMessage(userId: number, chatId: number, content: string) {

        const members = await this.chat.getRoomMembers(chatId)

        for(let member of members) {
            if(member.blocked) throw new AccessDeniedError(
                'User #'+member.userId+' has blocked incoming chat messages in chatroom #'+chatId
            )
            /*
            const allowed = userId == member.userId || await this.checkAllowedChatByPrivacySettings(member.userId, userId)
            if(!allowed) throw new AccessSettingsViolationError(
                'User #'+member.userId+' does not allow sending chat message to them'
            )
            */
        }

        const [message, profile] = await Promise.all([
            this.chat.sendMessage(chatId, userId, content),
            this.profiles.getProfile(userId)
        ])

        this.awards.dispatchProgress({
            userId, handler: 'chat_messages', progress: 1, type: 'add'
        })

        await Promise.all(members.map(async member => {
            
            const evt : ChatMessageEventType = {
                id: randomUUID(),
                type: 'chat_message',
                data: {
                    id: message.id,
                    chatId,
                    from: userId,
                    profile,
                    content,
                    iat: Date.now()
                }
            }

            await this.dispatcher.dispatch(member.userId.toString(), [evt])
            await this.updateCachedChatRoomsData(member.userId, rooms => {
                let updated = false
                rooms.map(room => {
                    if(room.id == chatId){
                        room.lastMessage = message
                        if(member.userId != userId) room.unseen += 1
                        room.updatedAt = Date.now()
                        updated = true
                    }
                })
                return updated
            })

            if(member.userId != userId) {

                this.notification_dispatcher.dispatchImmediateNotification('chat_message', [member.userId])
                
            }

        }))

    }

    async getChatHistory(
        userId: number,
        chatId: number,
        params: { limit: number, page: number, after?: number, before?: number } = {
            page: 0, limit: CHAT_MESSAGES_PER_PAGE_REQUEST
        },
    ): Promise<DbChatMessage[]> {

        const history = await this.chat.getMessages(chatId, userId, params),
            last = history
                ? history.sort((m1, m2) => m1.iat < m2.iat ? 1 : -1)[0]
                : undefined

        if(last && params.page == 0) {
            const updatedLastseen = await this.chat.updateChatroomLastSeenMessageId(chatId, userId, last.id)
            if(updatedLastseen){
                await this.updateCachedChatRoomsData(userId, rooms => {
                    let updated : boolean = false
                    rooms.map(room => {
                        if(room.id == chatId) {
                            room.unseen = 0
                            updated = true
                        }
                    })
                    return updated
                })
            }
        }

        return history

    }

    async setChatBlock(userId: number, chatId: number) {

        await this.chat.setChatBlock(userId, chatId)

        await this.updateCachedChatRoomsData(userId, rooms => {
            let before = rooms.length
            rooms = rooms.filter(room => room.id != chatId)
            return before > rooms.length
        })
        
    }

    async clearChatHistory(userId: number, chatId: number){

        const members = await this.chat.clearChatHistory(userId, chatId)

        await Promise.all(members.map(member => {
            return this.updateCachedChatRoomsData(member.userId, rooms => {
                let updated = false
                rooms.map(room => {
                    if(room.id == chatId){
                        room.lastMessage = undefined
                        room.unseen = 0
                        updated = true
                    }
                })
                return updated
            })
        }))

    }

}