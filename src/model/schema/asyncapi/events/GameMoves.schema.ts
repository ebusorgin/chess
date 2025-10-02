import { ApiProperty } from "@nestjs/swagger";
import { ChessGameMoveEvent } from "../../../../types/events/event_types/GameMove.event";
import { ChessGamePosition } from "../../../../types/model/ChessGame.model";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { FENToAvailUCIMoves } from "../../../../modules/helpers/chess/Notations.helpers";

class GameMoveEventBodySchema
implements ChessGameMoveEvent {

    @ApiProperty({
        type: Number,
        description: 'Game indentifier in which a move has been made',
        example: 1337
    })
    gameId!: number;

    @ApiProperty({
        type: String,
        description: 'Position from which a move has been made. Usually a playside like "w" or "b"',
        example: 'w'
    })
    by!: ChessGamePosition;

    @ApiProperty({
        type: Number,
        description: 'Move order number (for order tracking in case of multicapture explosions or state desync)',
        example: 0
    })
    orderNum!: number

    @ApiProperty({
        type: String,
        description: 'Actual move notation',
        example: 'e2e4'
    })
    move!: string;

    @ApiProperty({
        type: String,
        description: 'Resulting board state produced by handling a move, composed to a common notation.',
        example: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    })
    result_fen!: string;

    @ApiProperty({
        type: [String],
        description: 'List of valid moves from current position. Is empty when requester is not eligible for next move',
        example: FENToAvailUCIMoves('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')
    })
    moves!: string[]

    @ApiProperty({
        type: Number,
        description: 'Amount of moves remaining before draw will be issued for a game. '+
        'Defaults to -1 unless there is a predictable draw scenario available',
        example: -1
    })
    untilDraw!: number;

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when a move has been made',
        example: new Date().getTime()
    })
    iat!: number;

}

class GameMoveEventSchema
extends WsServerEvent<'move', ChessGameMoveEvent>{

    @ApiProperty({
        type: String,
        description: 'Event type: `move`',
        example: 'move'
    })
    declare type: 'move'

    @ApiProperty({
        type: GameMoveEventBodySchema,
        description: 'Game move event body',
    })
    declare data: GameMoveEventBodySchema
    
}

export class WsGameMoveEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: GameMoveEventSchema,
        description: 'Game move event'
    })
    declare body: GameMoveEventSchema;

}

export const WsGameMoveOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/game_move',
    description: 'Event `move`\n\n'+
    'Received from server when a move has been made in a game that subscriber user participating in. Includes subscriber\'s own moves',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerGameMoveEvent',
        payload: WsGameMoveEvent
    }
}