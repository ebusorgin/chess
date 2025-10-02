import { ApiProperty } from "@nestjs/swagger";
import { GameClockUpdateEvent } from "../../../../types/events/event_types/GameClockUpdate.event";
import { ChessGamePosition } from "../../../../types/model/ChessGame.model";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";


class ClockUpdateEventBodySchema implements GameClockUpdateEvent {

    @ApiProperty({
        type: Number,
        description: 'Remaining time on clock for white player to make a move',
        example: 180_000
    })
    w!: number

    @ApiProperty({
        type: Number,
        description: 'Remaining time on clock for black player to make a move',
        example: 143_860
    })
    b!: number

    @ApiProperty({
        type: String,
        description: 'A playside that should make a next move. '+
            'Also determines a playside for which a clock reduction timer should start with this update.',
        example: 'w'
    })
    next!: ChessGamePosition

    @ApiProperty({
        type: Number,
        description: 'Game ID',
        example: 42
    })
    gameId!: number;

}

class ClockUpdateEventSchema 
extends WsServerEvent<'clock', GameClockUpdateEvent>{

    @ApiProperty({
        type: String,
        description: 'Event type: `game_created`',
        example: 'clock'
    })
    declare type: 'clock'

    @ApiProperty({
        type: ClockUpdateEventBodySchema,
        description: 'Clock update event body',
    })
    declare data: ClockUpdateEventBodySchema

}

export class WsClockUpdateEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: ClockUpdateEventSchema,
        description: 'Clock update event'
    })
    declare body: ClockUpdateEventSchema;

}

export const WsClockUpdateOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/clock',
    description: 'Event `clock`\n\n'+
    'Received from server when a clock has been updated in a time-controlled game (e.g. matchmaking)',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerClockUpdateEvent',
        payload: WsClockUpdateEvent
    }
}