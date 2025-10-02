import { ApiProperty } from "@nestjs/swagger";
import { ChessGameMode, ChessGamePosition, SupportedChessGameModes } from "../../../types/model/ChessGame.model";
import { GenericAPISuccessResponse } from "./Generic.schema";
import { APIProfileSchema } from "./Profiles.schema";
import { ChessGameFinishReason, ChessGameFinishResult, SupportedChessGameFinishResults } from "../../../types/events/event_types/GameFinished.event";
import { IChessGameMove } from "../../../types/model/ChessGameMoves.model";
import { DEFAULT_LIST_FINISHED_GAMES_LIMIT, MAX_LIST_FINISHED_GAMES_LIMIT } from "../../../constants/GamesListing.constants";
import { IGameClockData } from "../../../types/model/GameClock.model";
import { APIGameClockSchema } from "./GameFlow.schema";


export class APIListActiveGamesRequest {}

class APIGamesListEntry {

    @ApiProperty({
        type: Number,
        description: 'Game ID',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: String,
        description: `Game mode: ${SupportedChessGameModes.map(m => '`'+m+'`').join(' / ')}`,
        example: 'lesson'
    })
    mode!: ChessGameMode;

    @ApiProperty({
        type: String,
        description: 'User\'s playside in a game: `w` or `b`',
        example: 'w'
    })
    position!: ChessGamePosition;

    @ApiProperty({
        type: Number,
        description: 'Game rating. For AI games = difficulty level'
    })
    rating!: number

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when a game hs been created',
        example: Date.now()
    })
    createdAt!: number

}

export class APIListActiveGamesResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [APIGamesListEntry],
        description: 'List of active games that a user is currently participating in'
    })
    games!: APIGamesListEntry[]

}

export class APIListFinishedGamesRequest {

    @ApiProperty({
        type: String,
        description: 'Amount of entries per screen page. '+
        'Defaults to '+DEFAULT_LIST_FINISHED_GAMES_LIMIT+' if not explicitly provided. '+
        'Max: '+MAX_LIST_FINISHED_GAMES_LIMIT,
        default: DEFAULT_LIST_FINISHED_GAMES_LIMIT,
        required: false
    })
    limit?: string

    @ApiProperty({
        type: String,
        description: 'List page number. Starts with 0 and defaults to 0 when not explicitly provided',
        default: 0,
        required: false
    })
    page?: string

    @ApiProperty({
        type: String,
        description: 'User ID to acquire finished games list from. '+
        'Defaults to authenticated user ID if not explicitly provided, otherwise could be limited by `showRecentGames` profile setting of a target user',
        default: undefined,
        required: false
    })
    userId?: string

}

class APIFinishedGamesListEntry extends APIGamesListEntry {

    @ApiProperty({
        type: APIProfileSchema,
        description: 'Finished game opponent profile data',
        required: false
    })
    opponent?: APIProfileSchema

    @ApiProperty({
        type: String,
        description: `Game finish result: ${
            SupportedChessGameFinishResults
            .map(r => '`'+r+'`').join(',')
        }`,
        example: 'win'
    })
    result!: ChessGameFinishResult

    @ApiProperty({
        type: String,
        description: 'Additional game finish reason info',
        example: 'resigned'
    })
    reason!: ChessGameFinishReason

}

export class APIListFinishedGamesResponse {

    @ApiProperty({
        type: Number,
        description: 'Total games played',
        example: 45
    })
    total!: number

    @ApiProperty({
        type: [APIFinishedGamesListEntry],
        description: 'List of latest finished games'
    })
    games!: APIFinishedGamesListEntry[]

    @ApiProperty({
        type: Number,
        description: 'Current list view page',
        example: 0
    })
    page!: number

}

export class APIGetGameHistoryRequest {

    @ApiProperty({
        type: String,
        description: 'Game ID',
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

class APIGameMoveSchema implements Omit<IChessGameMove, 'gameId'> {

    @ApiProperty({
        type: String,
        description: 'Moving playside: `b` or `w`',
        example: 'w'
    })
    by!: ChessGamePosition;

    @ApiProperty({
        type: Number,
        description: 'Move order number',
        example: 0
    })
    orderNum!: number;

    @ApiProperty({
        type: String,
        description: 'Move notation',
        example: 'e2e4'
    })
    move!: string;

    @ApiProperty({
        type: String,
        description: 'Resulting board state',
        example: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    })
    result!: string;

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when a move ha been made',
        example: Date.now()
    })
    iat!: number;

    @ApiProperty({
        type: APIGameClockSchema,
        description: 'Clock time record after a move has been made'
    })
    clock!: IGameClockData<ChessGamePosition>

}

export class APIGetGameHistoryResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [APIGameMoveSchema],
        description: 'Moves list'
    })
    history!: APIGameMoveSchema[]

    @ApiProperty({
        type: String,
        description: `Game finish result: ${
            SupportedChessGameFinishResults
                .map(r => '`'+r+'`').join(',')
        } or \`pending\``
    })
    result!: ChessGameFinishResult | 'pending'

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when a game has been created'
    })
    createdAt!: number

}