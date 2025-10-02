import { ApiProperty } from "@nestjs/swagger";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { ChatMessageEvent } from "../../../../types/events/event_types/ChatMessage.event";
import { WsProfileSchema } from "./common/WsProfiles.schema";


class ChatMessageBodySchema implements ChatMessageEvent {

    @ApiProperty({
        type: Number,
        description: 'Chat message unique ID',
        example: 1337
    })
    id!: number;
    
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
        type: WsProfileSchema,
        description: 'Message author profile',
        example: { userId: 1338, displayName: 'AquaMonkey', avatar: '', bio: 'I love chess!', country: 'US', hidden: false }
    })
    profile!: WsProfileSchema;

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

class ChatMessageEventSchema
extends WsServerEvent<'chat_message', ChatMessageEvent> {

    @ApiProperty({
        type: String,
        description: 'Event type: `chat_message`',
        example: 'chat_message'
    })
    declare type: 'chat_message'

    @ApiProperty({
        type: ChatMessageBodySchema,
        description: 'In-game message event body',
    })
    declare data: ChatMessageBodySchema

}

export class WsChatMessageEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: ChatMessageEventSchema,
        description: 'Chat message event'
    })
    declare body: ChatMessageEventSchema;

}

export const WsChatMessageOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/chat_message',
    description: 'Event `chat_message`\n\n'+
    'Received from server when a chat message has been delivered to a subscriber',
    tags: [{ name: 'Server Events' }, { name: 'Social' }],
    message: {
        name: 'ServerChatMessageEvent',
        payload: WsChatMessageEvent
    }
}