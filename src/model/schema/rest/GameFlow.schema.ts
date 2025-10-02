import { ApiProperty } from "@nestjs/swagger";
import { GenericAPISuccessResponse } from "./Generic.schema";
import { ChessGamePosition } from "../../../types/model/ChessGame.model";
import { IGameClockData } from "../../../types/model/GameClock.model";
import { APIExtendedProfileSchema } from "./Profiles.schema";
import { ChessGameFinishResult, SupportedChessGameFinishResults } from "../../../types/events/event_types/GameFinished.event";
import { APIDeskEntitySchema } from "./Desks.schema";
import { ClockInitialTimePerGamemode } from "../../../constants/ClocksControl.constants";
import { StartPositionFEN } from "../../../constants/Board.constants";
import { FENToAvailUCIMoves } from "../../../modules/helpers/chess/Notations.helpers";

export class APIGameMoveRequestBody {

    @ApiProperty({
        type: String,
        description: 'An actual move to make in game. Accepts multi-capture move notations',
        example: 'e2e4'
    })
    move!: string

    @ApiProperty({
        type: Number,
        description: 'Game ID',
        example: 42
    })
    gameId!: number

}

export class APIGameMoveResponseBody 
extends GenericAPISuccessResponse {

    @ApiProperty({
        type: String,
        description: 'Resulting board state composed into string after making a move or sequence of moves. '+
        'Can be used, though not recommended, as alternative to realtime server events processing to determine current board state. '+
        'Supports buffered captures in notation',
        example: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    })
    fen!: string

}

export class APIGetGameBoardQuery {

    @ApiProperty({
        type: String,
        description: 'Game ID to obtain board state for'
    })
    gameId!: string

}


export class APIGetGameBoardResponseBody 
extends GenericAPISuccessResponse {

    @ApiProperty({
        type: String,
        description: 'Current board state. Supports captured pieces buffering in notation',
        example: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    })
    fen!: string

    @ApiProperty({
        type: String,
        description: 'Current player payside on a board: `w` or `b`. For players who don\'t participate in a game (e.g. observers) - `undefined`',
        example: 'w'
    })
    playside!: string | undefined

    @ApiProperty({
        type: [String],
        description: 'List of valid moves from current position. Is empty when event receiver is not eligible for next move',
        example: FENToAvailUCIMoves(StartPositionFEN)
    })
    moves!: string[]

}

export class APIGameResignRequestBody {

    @ApiProperty({
        type: Number,
        description: 'ID of a game to resign from'
    })
    gameId!: number

}

export class APIGameResignResponseBody extends GenericAPISuccessResponse {}

export class APIGetGameClockRequest {

    @ApiProperty({
        type: String,
        description: 'Game ID',
        example: 42
    })
    gameId!: string

}

export class APIGameClockSchema implements IGameClockData<ChessGamePosition> {

    @ApiProperty({
        type: Number,
        description: 'Clock time remaining for white player, in milliseconds',
        example: 180_000
    })
    w!: number

    @ApiProperty({
        type: Number,
        description: 'Clock time remaining for black player, in milliseconds',
        example: 143_645
    })
    b!: number
    
    @ApiProperty({
        type: String,
        description: 'Playside for which a clock decrement is currently running: `w` or `b`',
        example: 'b'
    })
    next!: 'w' | 'b'

}

export class APIGetGameClockResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: APIGameClockSchema,
        description: 'Clock data'
    })
    clock!: APIGameClockSchema

}

export class APIGetClockConfigRequest {}

export class APIGetClockConfigResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: Object,
        description: 'Initial clock time per gamemode configuration',
        example: ClockInitialTimePerGamemode
    })
    config!: typeof ClockInitialTimePerGamemode

}

export class APIGetGamePlayersRequest {

    @ApiProperty({
        type: String,
        description: 'Game ID',
        example: 42
    })
    gameId!: string

}

class APIGamePlayerSchema {

    @ApiProperty({
        type: 'Playside of a player participating in a game: `w` or `b`',
        example: 'w'
    })
    position!: ChessGamePosition

    @ApiProperty({
        type: APIExtendedProfileSchema,
        description: 'Game participant profile'
    })
    extended_profile!: APIExtendedProfileSchema

    @ApiProperty({
        type: APIDeskEntitySchema,
        description: 'Desk used by a player',
        example: {
            desk_id: 'default',
            wins: 12
        }
    })
    desk!: APIDeskEntitySchema

}

export class APIGetGamePlayersResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [APIGamePlayerSchema],
        description: 'List of players participating in a game'
    })
    players!: APIGamePlayerSchema[]

}

export class APIGetGameResultRequest {

    @ApiProperty({
        type: String,
        description: 'Game ID for which to obtain finish result',
        example: 42
    })
    gameId!: string

    @ApiProperty({
        type: String,
        description: 'User ID of a game participant (e.g. when observing other player\'s games history)',
        required: false
    })
    userId?: string

}

export class APIGetGameResultResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: String,
        description: `Game finish result: ${
            SupportedChessGameFinishResults
                .map(r => '`'+r+'`').join(',')
        } or \`pending\``
    })
    result!: ChessGameFinishResult | 'pending'

}