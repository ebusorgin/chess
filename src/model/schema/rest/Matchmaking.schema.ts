import { ApiProperty } from "@nestjs/swagger";
import { GenericAPIError, GenericAPISuccessResponse } from "./Generic.schema";


export class APIMatchmakingFindGameRequest {}

export class APIMatchmakingFindGameResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: Number,
        description: 'Found game ID',
        example: 42
    })
    gameId!: number

}

export class APIMatchmakingFindGameInterruptResponse extends GenericAPIError {}

export class APIMatchmakingCancelSeekRequest {}

export class APIMatchmakingCancelSeekResponse extends GenericAPISuccessResponse {}

export class APIMatchmakingAccessibilityCheckRequest {}

export class APIMatchmakingAccessibilityCheckResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: Boolean,
        description: 'Determines whether matchmaking seek is accessible for a current user',
        example: false
    })
    available!: boolean

    @ApiProperty({
        type: String,
        description: 'Reason why matchmaking seek is not accessible: `paywall`, `frequent_leaves`, or an empty string if there is no limitation',
        example: 'paywall'
    })
    reason!: string

    @ApiProperty({
        type: Number,
        description: 'Remaining time in milliseconds until the user can seek a game again',
        example: 180_000
    })
    retryAfter!: number

}