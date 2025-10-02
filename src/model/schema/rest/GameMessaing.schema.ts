import { ApiProperty } from "@nestjs/swagger"
import { GenericAPISuccessResponse } from "./Generic.schema"
import { IChatMember, IChatMessage, IChatRoom } from "../../../types/model/Chat.model"
import { APIProfileSchema } from "./Profiles.schema"
import { CHAT_INSTANCES_PER_PAGE_REQUEST, CHAT_MESSAGES_PER_PAGE_REQUEST } from "../../../constants/Chat.constants"


export class APISendGameEmoteRequest {

    @ApiProperty({
        type: Number,
        description: 'Game ID to send an emote message to',
        example: 42
    })
    gameId!: number

    @ApiProperty({
        type: String,
        description: 'String identifier of an emote type',
        example: 'emoji:rofl'
    })
    type!: string
    
}

export class APISendGameEmoteResponse extends GenericAPISuccessResponse {}

export class APICreateChatRequest {

    @ApiProperty({
        type: Number,
        description: 'User ID to create a chat conversation with',
        example: 1338
    })
    withUserId!: number

}

export class APIGetChatRoomRequest {

    @ApiProperty({
        type: String,
        description: 'Chat conversation unique identifier',
        example: 1234
    })
    chatId!: string

}

class APIChatRoomInfo implements IChatRoom {

    @ApiProperty({
        type: Number,
        description: 'Chat room identifier',
        example: 1234
    })
    id!: number

    @ApiProperty({
        type: Number,
        description: 'Chat conversation creator user ID',
        example: 1337
    })
    createdBy!: number

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when a chat conversation has been created',
        example: Date.now() - 86_400_000
    })
    createdAt!: number

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when a chat conversation has been updated (e.g. new messages arrived)'
    })
    updatedAt!: number

    @ApiProperty({
        type: Boolean,
        description: 'Whether a chat conversation is blocked by a user or other chat members',
        example: false
    })
    blocked!: boolean

}

class APIChatMemberInfo implements Omit<IChatMember, 'roomId'> {

    @ApiProperty({
        type: Number,
        description: 'User ID of a chat member',
        example: 1337
    })
    userId!: number

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when a user has joined a conversation',
        example: Date.now() - 43_200_000
    })
    joinedAt!: number

    @ApiProperty({
        type: Number,
        description: 'Unique incremental identifier of a last message that was seen by a chat member',
        example: 1
    })
    lastSeenMessageId!: number

    @ApiProperty({
        type: APIProfileSchema,
        description: 'Chat member profile data'
    })
    profile!: APIProfileSchema

    @ApiProperty({
        type: Boolean,
        description: 'Whether a chat member has blocked incoming messages from a current chat room'
    })
    blocked!: boolean

}

class APIChatRoomWithMembers extends APIChatRoomInfo {

    @ApiProperty({
        type: [APIChatMemberInfo],
        description: 'List of chat conversation members',
        example: [
            ((member) => {
                member.profile = new APIProfileSchema()
                member.profile.avatar = ''
                member.profile.bio = '',
                member.profile.displayName = 'AquaMonkey',
                member.profile.userId = 1337
                member.profile.hidden = false
                member.profile.country = 'US'
                member.joinedAt = Date.now() - 43_200_000
                member.lastSeenMessageId = 0
                member.userId = 1337
                member.blocked = false
                return member
            })(new APIChatMemberInfo()),
            ((member) => {
                member.profile = new APIProfileSchema()
                member.profile.avatar = ''
                member.profile.bio = '',
                member.profile.displayName = 'AquaMonkey2',
                member.profile.userId = 1338
                member.profile.hidden = false
                member.profile.country = 'US'
                member.joinedAt = Date.now() - 86_400_000
                member.lastSeenMessageId = 0
                member.userId = 1338
                member.blocked = true
                return member
            })(new APIChatMemberInfo())
        ]
    })
    members!: APIChatMemberInfo[]

}

export class APIChatRoomInfoResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: APIChatRoomWithMembers,
        description: 'Chat conversation instance data'
    })
    room!: APIChatRoomWithMembers

}

class APIChatMessage implements IChatMessage {

    @ApiProperty({
        type: Number,
        description: 'Chat message unique identifier (incremental)',
        example: 14
    })
    id!: number
    
    @ApiProperty({
        type: Number,
        description: 'Chat ID for which a message has been received',
        example: 42
    })
    chatId!: number;

    @ApiProperty({
        type: Number,
        description: 'Messsage author user ID',
        example: 1338
    })
    from!: number;

    @ApiProperty({
        type: String,
        description: 'Chat message content.',
        example: 'Hello, World!'
    })
    content!: string;

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when a message has been delivered',
        example: Date.now()
    })
    iat!: number;

}

class APIChatRoomListEntry extends APIChatRoomWithMembers {

    @ApiProperty({
        type: Number,
        description: 'Amount of unread messages by a user'
    })
    unseen!: number

    @ApiProperty({
        type: APIChatMessage,
        required: false,
        description: ''
    })
    lastMessage: APIChatMessage | undefined

    @ApiProperty({
        type: [APIChatMemberInfo],
        description: 'Profile data of other players that are in a chat conversation. Excludes profile data of a requester user',
        example: [
            ((member) => {
                member.profile = new APIProfileSchema()
                member.profile.avatar = ''
                member.profile.bio = '',
                member.profile.displayName = 'AquaMonkey2',
                member.profile.userId = 1338
                member.profile.hidden = false
                member.profile.country = 'US'
                member.joinedAt = Date.now() - 86_400_000
                member.lastSeenMessageId = 0
                member.userId = 1338
                member.blocked = false
                return member
            })(new APIChatMemberInfo())
        ]
    })
    declare members: APIChatMemberInfo[]

}

export class APIListChatRoomsRequest {

    @ApiProperty({
        type: String,
        description: 'Pagination page number. Defaults to 0 if not specified',
        example: '0',
        required: false
    })
    page?: string

    @ApiProperty({
        type: String,
        description: 'Entries limit per page requested. Defaults to '+CHAT_INSTANCES_PER_PAGE_REQUEST+
        ' as maximum allowed value',
        required: false,
        default: CHAT_INSTANCES_PER_PAGE_REQUEST.toString()
    })
    limit?: string

    @ApiProperty({
        type: String,
        description: 'Include chats without messages (0 = false, 1 = true)',
        example: '0',
        default: '0',
        required: false
    })
    withEmpty?: string

}

export class APIListChatRoomsResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [APIChatRoomListEntry],
        description: 'List of currently open chat conversations'
    })
    rooms!: APIChatRoomListEntry[]

    @ApiProperty({
        type: Number,
        description: 'Total amount of chat conversations available',
        example: 42
    })
    total!: number

    @ApiProperty({
        type: Number,
        description: 'Current page number',
        example: 0
    })
    page!: number

}

export class APISendChatMessageRequest {

    @ApiProperty({
        type: Number,
        description: 'Chat conversation instance unique identifier',
        example: 1234
    })
    chatId!: number

    @ApiProperty({
        type: String,
        description: 'Chat message to deliver',
        example: 'Hello, World!'
    })
    content!: string

}

export class APISendChatMessageResponse extends GenericAPISuccessResponse {}

export class APIGetChatHistoryRequest {

    @ApiProperty({
        type: String,
        description: 'Chat room unique identifier',
        example: '1234'
    })
    chatId!: string

    @ApiProperty({
        type: String,
        description: 'Pagination page number. Defaults to 0 if not specified',
        example: '0',
        required: false
    })
    page?: string

    @ApiProperty({
        type: String,
        description: 'Message limit per page requested. Defaults to '+CHAT_MESSAGES_PER_PAGE_REQUEST+
        ' as maximum allowed value',
        required: false
    })
    limit?: string

    @ApiProperty({
        type: String,
        description: 'Message ID to fetch messages after. If not specified, fetches the latest messages',
        required: false
    })
    after?: string

    @ApiProperty({
        type: String,
        description: 'Message ID to fetch messages before. If not specified, fetches the latest messages',
        required: false
    })
    before?: string

}

export class APIGetChatHistoryResponse {

    @ApiProperty({
        type: [APIChatMessage],
        description: 'List of chat messages'
    })
    messages!: APIChatMessage[]

}

export class APISetChatBlockRequest {

    @ApiProperty({
        type: Number,
        description: 'Chat conversation unique identifier',
        example: 1234
    })
    chatId!: number

}

export class APISetChatBlockResponse extends GenericAPISuccessResponse {}

export class APIClearChatHistoryRequest {

    @ApiProperty({
        type: Number,
        description: 'Chat conversation unique identifier',
        example: 1234
    })
    chatId!: number

}

export class APIClearChatHistoryResponse extends GenericAPISuccessResponse {}

export class APICountTotalUnseenRequest {}

export class APICountTotalUnseenResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: Number,
        description: 'Total amount of unseen messages'
    })
    total!: number

}