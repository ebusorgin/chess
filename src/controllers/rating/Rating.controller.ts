import { Controller, Get, HttpStatus, Req, Res } from "@nestjs/common";
import { LeaderboardsProvider } from "../../providers/Leaderboards.provider";
import { Request, Response } from 'express'
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { APIGetGlobalBoardRequest, APIGetLeaderboardResponse, APIGetMonthlyBoardRequest, APIGetRatingStatsRequestQuery, APIGetRatingStatsResponseBody, APIGetTotalRatingRequest, APIGetTotalRatingResponse, APIGetWeeklyBoardRequest } from "../../model/schema/rest/Ratings.schema";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";

@Controller('rating')
@ApiTags('Ratings and Leadeboards')
export class RatingController {

    constructor(
        private lb: LeaderboardsProvider
    ){}

    @Get('board/monthly')
    @ApiOperation({ summary: 'Get monthly ranking leaderboard' })
    @UseJWT(false)
    @ApiQuery({
        type: () => APIGetMonthlyBoardRequest,
        description: 'Get monthly global rating leaderboard for all game modes'
    })
    @ApiResponse({
        type: () => APIGetLeaderboardResponse,
        status: HttpStatus.OK,
        description: 'Successfully obtained a leaderboard'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getMonthlyBoard(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetMonthlyBoardRequest>,
        @Res() response: Response<APIGetLeaderboardResponse | GenericAPIError>
    ){

        try {

            const { authData } = request.params,
                userId = authData && authData.userId ? +authData.userId : undefined

            const board = await this.lb.getMontlyBoard(0, userId)

            return response.status(HttpStatus.OK)
                .json({ success: true, board })
            
        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('board/weekly')
    @ApiOperation({ summary: 'Get weekly ranking leaderboard' })
    @UseJWT(false)
    @ApiQuery({
        type: () => APIGetWeeklyBoardRequest,
        description: 'Get weekly global rating leaderboard for all game modes'
    })
    @ApiResponse({
        type: () => APIGetLeaderboardResponse,
        status: HttpStatus.OK,
        description: 'Successfully obtained a leaderboard'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getWeeklyBoard(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetWeeklyBoardRequest>,
        @Res() response: Response<APIGetLeaderboardResponse | GenericAPIError>
    ){

        try {

            const { authData } = request.params,
                userId = authData && authData.userId ? +authData.userId : undefined

            const board = await this.lb.getWeeklyBoard(0, userId)

            return response.status(HttpStatus.OK)
                .json({ success: true, board })
            
        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('board/world')
    @ApiOperation({ summary: 'Get worldwide ranking leaderboard' })
    @UseJWT(false)
    @ApiQuery({
        type: () => APIGetGlobalBoardRequest,
        description: 'Get all-time global rating leaderboard for all game modes'
    })
    @ApiResponse({
        type: () => APIGetLeaderboardResponse,
        status: HttpStatus.OK,
        description: 'Successfully obtained a leaderboard'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getGlobalBoard(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetGlobalBoardRequest>,
        @Res() response: Response<APIGetLeaderboardResponse | GenericAPIError>
    ){

        try {

            const { authData } = request.params,
                userId = authData && authData.userId ? +authData.userId : undefined

            const board = await this.lb.getWorldBoard(0, userId)

            return response.status(HttpStatus.OK)
                .json({ success: true, board })
            
        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('total')
    @ApiOperation({ summary: 'Get user\'s total rating value'})
    @UseJWT()
    @RateLimit(30)
    @ApiQuery({
        type: () => APIGetTotalRatingRequest,
        description: 'Get total rating value of a user'
    })
    @ApiResponse({
        type: () => APIGetTotalRatingResponse,
        status: HttpStatus.OK,
        description: 'Successfully obtained total rating value'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getTotalRating(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetTotalRatingRequest>,
        @Res() response: Response<APIGetTotalRatingResponse | GenericAPIError>
    ){

        try {

            const userId = request.query.userId || request.params.authData.userId

            const total = await this.lb.getTotalRating(+userId)

            return response.status(HttpStatus.OK)
                .json({ success: true, total })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('stats')
    @ApiOperation({ summary: 'Get user\'s ranking statistics for timeline graphs' })
    @UseJWT()
    @RateLimit(30)
    @ApiQuery({
        type: () => APIGetRatingStatsRequestQuery,
        description: 'Get list of user\'s rating shift stats for timeline graph'
    })
    @ApiResponse({
        type: () => APIGetRatingStatsResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully obtained rating shift stats'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getRatingStats(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetRatingStatsRequestQuery>,
        @Res() response: Response<APIGetRatingStatsResponseBody | GenericAPIError>
    ){

        try {

            const userId = request.query.userId || request.params.authData.userId,
                { from } = request.query,
                timestamp = +from

            if(timestamp || timestamp === 0) {
                const stats = await this.lb.getRatingStats(+userId, timestamp)
                return response.status(HttpStatus.OK)
                    .json({ success: true, stats })
            } else return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: 'Invalid `from` request field: '+from+'; Should be a timestamp in milliseconds'})

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}