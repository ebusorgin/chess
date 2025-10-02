import { ApiProperty } from "@nestjs/swagger";
import { ChessGamePosition } from "../../../types/model/ChessGame.model";
import { GenericAPISuccessResponse } from "./Generic.schema";


export class APIGetGameStatsSummaryRequest {

    @ApiProperty({
        type: String,
        description: 'Game counters stat type: `w`, `b` or `all`',
        default: 'all'
    })
    type!: 'all' | ChessGamePosition

    @ApiProperty({
        type: String,
        required: false,
        description: 'User ID for which to obtain game stats. Defaults to authenticated user ID if not explicitly provided'
    })
    userId?: string

}

export class APIGamesPlayedStatsSchema {

    @ApiProperty({
        type: Number,
        description: 'Number of games won',
        example: 3
    })
    won!: number

    @ApiProperty({
        type: Number,
        description: 'Number of games lost',
        example: 2
    })
    lost!: number

    @ApiProperty({
        type: Number,
        description: 'Number of games drawn',
        example: 1
    })
    drawn!: number

}

export class APIGetGameStatsSummaryResponse
extends GenericAPISuccessResponse {

    @ApiProperty({
        type: APIGamesPlayedStatsSchema,
        description: 'Played games summary'
    })
    stats!: APIGamesPlayedStatsSchema

}