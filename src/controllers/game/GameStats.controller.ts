import { Controller, Get, HttpStatus, Req, Res } from "@nestjs/common";
import { GameStatsProvider } from "../../providers/GameStats.provider";
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { APIGetGameStatsSummaryRequest, APIGetGameStatsSummaryResponse } from "../../model/schema/rest/GameStats.schema";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";


@Controller('game_stats')
@ApiTags('Player stats')
export class GameStatsController {

    constructor(
        private games: GameStatsProvider
    ){}

    @Get('summary')
    @ApiOperation({ summary: 'Get played games statistics' })
    @UseJWT()
    @RateLimit(10)
    @ApiQuery({
        type: () => APIGetGameStatsSummaryRequest,
        description: 'Get number of played games for pie chart (won, lost, drawn)'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIGetGameStatsSummaryResponse,
        description: 'Successfully obtained stats'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getGamesPlayedSummary(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetGameStatsSummaryRequest>,
        @Res() response: Response<APIGetGameStatsSummaryResponse | GenericAPIError>
    ){

        try {

            const userId = request.query.userId || request.params.authData.userId,
                { type } = request.query

            if(['all', 'w', 'b'].indexOf(type) == -1)
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Unrecognized `type` parameter: '+type})

            const stats = await this.games.getGamesPlayedStats(
                +userId,
                type == 'all' ? ['w', 'b'] : [type],
                ['online', 'private']
            )

            return response.status(HttpStatus.OK)
                .json({ success: true, stats })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}