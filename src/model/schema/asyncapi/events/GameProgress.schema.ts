import { ApiProperty } from "@nestjs/swagger";
import { GameProgressEvent } from "../../../../types/events/event_types/GameProgress.event";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";


class GameProgressEventBodySchema
implements GameProgressEvent {

    @ApiProperty({
        type: Number,
        description: 'Game ID',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: Number,
        description: 'Current game progress value',
        example: 3
    })
    current!: number;

    @ApiProperty({
        type: Number,
        description: 'Maximum progress value',
        example: 14
    })
    max!: number;

}

class GameProgressEventSchema extends WsServerEvent<'game_progress', GameProgressEvent> {

    @ApiProperty({
        type: String,
        description: 'Event type: `game_progress`',
        default: 'game_progress'
    })
    declare type: 'game_progress'

    @ApiProperty({
        type: GameProgressEventBodySchema,
        description: 'Game progress event body'
    })
    declare data: GameProgressEventBodySchema

}

export class WsGameProgressEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: GameProgressEventSchema,
        description: 'Game progress shift event'
    })
    declare body: GameProgressEventSchema

}

export const WsGameProgressOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/game_progress',
    description: 'Event `game_progress`\n\n'+
    'Received from server when there is a progress update happened in a played game (like scenarios with progressbars)',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay'}],
    message: {
        name: 'ServerGameProgressEvent',
        payload: WsGameProgressEvent
    }
}