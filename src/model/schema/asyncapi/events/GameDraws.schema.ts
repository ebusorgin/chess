import { ApiProperty } from "@nestjs/swagger";
import { ChessDrawDeclinedEvent, ChessDrawRequestEvent } from "../../../../types/events/event_types/GameDrawRequest.event";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";


class GameDrawRequestEventBodySchema 
implements ChessDrawRequestEvent {

    @ApiProperty({
        type: Number,
        description: 'Game ID at which a draw request has been received from opponent',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: Number,
        description: 'Move order number associated with incoming draw request',
        example: 3
    })
    atMove!: number;
    
}

class GameDrawRequestEventSchema
extends WsServerEvent<'draw_offer', GameDrawRequestEventBodySchema> {

    @ApiProperty({
        type: String,
        description: 'Event type: `draw_offer`',
        example: 'draw_offer'
    })
    declare type: 'draw_offer';

    @ApiProperty({
        type: GameDrawRequestEventBodySchema,
        description: 'Draw offer event body'
    })
    declare data: GameDrawRequestEventBodySchema

}

export class WsGameDrawRequestedEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: GameDrawRequestEventSchema,
        description: 'Draw offer event'
    })
    declare body: GameDrawRequestEventSchema;

}

export const WsGameDrawRequestOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/draw_offer',
    description: 'Event `draw_offer`\n\n'+
    'Received from server when player\'s opponent offered them a draw in any of played games',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerDrawRequestedEvent',
        payload: WsGameDrawRequestedEvent
    }
}

class GameDrawDeclinedEventBodySchema 
implements ChessDrawDeclinedEvent {

    @ApiProperty({
        type: Number,
        description: 'Game ID at which a draw request has been declined by opponent',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: Number,
        description: 'Move order number associated with a draw decline',
        example: 3
    })
    atMove!: number;
    
}

class GameDrawDeclinedEventSchema
extends WsServerEvent<'draw_declined', GameDrawDeclinedEventBodySchema> {

    @ApiProperty({
        type: String,
        description: 'Event type: `draw_declined`',
        example: 'draw_declined'
    })
    declare type: 'draw_declined';

    @ApiProperty({
        type: GameDrawDeclinedEventBodySchema,
        description: 'Draw decline event body'
    })
    declare data: GameDrawDeclinedEventBodySchema

}

export class WsGameDrawDeclinedEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: GameDrawDeclinedEventSchema,
        description: 'Draw decline event'
    })
    declare body: GameDrawDeclinedEventSchema;

}

export const WsGameDrawDeclinedOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/draw_declined',
    description: 'Event `draw_declined`\n\n'+
    'Received from server when player\'s opponent have declined their draw offer in any of played games',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerDrawDeclinedEvent',
        payload: WsGameDrawDeclinedEvent
    }
}
