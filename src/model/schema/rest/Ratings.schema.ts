import { ApiProperty } from "@nestjs/swagger";
import { ChessGameMode, SupportedChessGameModes } from "../../../types/model/ChessGame.model";
import { GenericAPISuccessResponse } from "./Generic.schema";
import { LeaderboardEntryDTO, LeaderboardDTO } from "../../cache/Leaderboard.cachemodel";
import { APIExtendedProfileSchema } from "./Profiles.schema";
import { IRatingEntry, IRatingStatRecord } from "../../../types/model/Ratings.model";


export class APIGetLeaderboardRequest {

    @ApiProperty({
        type: String,
        description: `Game mode: ${SupportedChessGameModes.map(m => '`'+m+'`').join(' / ')}`,
        example: SupportedChessGameModes[0]
    })
    mode!: ChessGameMode

}

export class APIGetWeeklyBoardRequest {}

export class APIGetMonthlyBoardRequest {}

export class APIGetGlobalBoardRequest {}

export class APIGetCountryBoardRequest {

    @ApiProperty({
        type: String,
        description: 'Country code (ISO3166-A2). Used only in non-authorized requests, '+
        'otherwise obtained from authenticated user profile',
        required: false,
        example: 'US'
    })
    country?: string

}

export class APILeaderboardHeadlessEntrySchema
implements Omit<IRatingEntry, 'mode'> {

    @ApiProperty({
        type: Number,
        description: 'Leaderboard entry owner user ID',
        example: 1337
    })
    userId!: number;

    @ApiProperty({
        type: Number,
        description: 'Rating value',
        example: 1001
    })
    value!: number;

    @ApiProperty({
        type: Number,
        description: 'Position in current leaderboard list'
    })
    position!: number;

}

export class APILeaderboardEntrySchema
extends APILeaderboardHeadlessEntrySchema 
implements LeaderboardEntryDTO {

    @ApiProperty({
        type: Boolean,
        required: false,
        description: 'Highlited entry. Initially represent entry that belongs to user who requested a board',
    })
    highlight?: boolean | undefined;

    @ApiProperty({
        type: APIExtendedProfileSchema,
        description: 'Entry owner profile data'
    })
    extended_profile!: APIExtendedProfileSchema;

}

export class APIGetLeaderboardResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [APILeaderboardEntrySchema],
        description: 'Leaderboard as list'
    })
    board!: LeaderboardDTO

}

export class APIGetMyRatingRequest extends APIGetLeaderboardRequest {}

export class APIGetMyRatingResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: Number,
        description: 'Current position of a player in leaderboard',
        example: 412
    })
    position!: number

    @ApiProperty({
        type: APILeaderboardHeadlessEntrySchema,
        description: 'Rating entry data'
    })
    entry!: IRatingEntry

}

export class APIGetTotalRatingRequest {

    @ApiProperty({
        type: String,
        description: 'User ID for which to obtain rating shift stats entries. Defaults to authenticated user ID if not explicitly provided',
        required: false
    })
    userId?: string
    
}

export class APIGetTotalRatingResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: Number,
        description: 'Total rating value',
        example: 123
    })
    total!: number

}

export class APIGetRatingStatsRequestQuery {

    @ApiProperty({
        type: String,
        description: 'Timestamp in milliseconds from which to obtain rating shift stats entries'
    })
    from!: string

    @ApiProperty({
        type: String,
        description: 'User ID for which to obtain rating shift stats entries. Defaults to authenticated user ID if not explicitly provided',
        required: false
    })
    userId?: string

}

export class APIRatingShiftStatSchema
implements Omit<IRatingStatRecord, 'mode' | 'userId'> {

    @ApiProperty({
        type: Number,
        description: 'Periodical rating shift value',
        example: 4
    })
    value!: number;

    @ApiProperty({
        type: Number,
        description: 'Rating shift period start time (UTC timestamp in mulliseconds)'
    })
    period!: number;

}

export class APIGetRatingStatsResponseBody
extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [APIRatingShiftStatSchema],
        description: 'List of rating shift stat entries, separated by periods of 1 hour'
    })
    stats!: APIRatingShiftStatSchema[]

}