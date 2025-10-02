import { ApiProperty } from "@nestjs/swagger";
import { GameChatMessageEvent } from "../../../../types/events/event_types/GameChatMessage.event";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";


class GameChatMessageBodySchema implements GameChatMessageEvent {
    
    @ApiProperty({
        type: Number,
        description: 'Game ID for which a message has been receied',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: Number,
        description: 'Messsage author user ID',
        example: 1338
    })
    from!: number;

    @ApiProperty({
        type: String,
        description: 'Message type. Contains client-handled message type. '+
        'Requires coordination between clients about supported message types.',
        example: 'emote:rofl'
    })
    type!: string;

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when a message has been delivered',
        example: Date.now()
    })
    iat!: number;

}

class GameMessageEventSchema
extends WsServerEvent<'game_message', GameChatMessageEvent> {

    @ApiProperty({
        type: String,
        description: 'Event type: `game_message`',
        example: 'game_message'
    })
    declare type: 'game_message'

    @ApiProperty({
        type: GameChatMessageBodySchema,
        description: 'In-game message event body',
    })
    declare data: GameChatMessageBodySchema

}

export class WsGameMessageEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: GameMessageEventSchema,
        description: 'In-game message event'
    })
    declare body: GameMessageEventSchema;

}

export const WsGameMessageOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/game_message',
    description: 'Event `game_message`\n\n'+
    'Received from server when an in-game message has been delivered to a subscriber',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerGameMessageEvent',
        payload: WsGameMessageEvent
    }
}