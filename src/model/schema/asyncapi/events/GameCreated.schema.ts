import { ApiProperty } from "@nestjs/swagger";
import { ChessGameCreatedEvent } from "../../../../types/events/event_types/GameCreated.event";
import { ChessGameMode, ChessGamePosition, SupportedChessGameModes } from "../../../../types/model/ChessGame.model";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { StartPositionFEN } from "../../../../constants/Board.constants";
import { Chess } from 'chess-js'

class GameCreatedEventBodySchema 
implements ChessGameCreatedEvent {

    @ApiProperty({
        type: Number,
        description: 'ID of created game',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: String,
        description: 'Game mode: '+SupportedChessGameModes.join(','),
        example: 'ai'
    })
    mode!: ChessGameMode;

    @ApiProperty({
        type: String,
        description: 'Initial board state of created game. '+
        'Includes buffered captures notation support',
        example: StartPositionFEN
    })
    fen!: string;

    @ApiProperty({
        type: [String],
        description: 'List of valid moves from current position. Is empty when requester is not eligible for next move',
        example: (() => {
        
            const operator = new Chess()
            operator.load('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')
            return operator.moves()

        })()
    })
    moves!: string[];

    @ApiProperty({
        type: Number,
        description: 'For multiplayer games = average participants rating; For AI games = difficulty level',
        example: 0
    })
    rating!: number

    @ApiProperty({
        type: String,
        description: 'Player\'s playside in a created game: `b` or `w`',
        example: 'w'
    })
    playingAs!: ChessGamePosition;

}

class GameCreatedEventSchema
extends WsServerEvent<'game_created', ChessGameCreatedEvent> {

    @ApiProperty({
        type: String,
        description: 'Event type: `game_created`',
        example: 'game_created'
    })
    declare type: 'game_created'

    @ApiProperty({
        type: GameCreatedEventBodySchema,
        description: 'Game created event body',
    })
    declare data: GameCreatedEventBodySchema

}

export class WsGameCreatedEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: GameCreatedEventSchema,
        description: 'Game created event'
    })
    declare body: GameCreatedEventSchema;

}

export const WsGameCreatedOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/game_created',
    description: 'Event `game_created`\n\n'+
    'Received from server when a game has been created and subscribed user has successfully joined it',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerGameCreatedEvent',
        payload: WsGameCreatedEvent
    }
}