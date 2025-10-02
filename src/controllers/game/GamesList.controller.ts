import { Controller, Get, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiProduces, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Request, Response } from 'express'
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { GameFlowHandlersProvider } from "../../providers/GameFlowHandlers.provider";
import { APIGetGameHistoryRequest, APIGetGameHistoryResponse, APIListActiveGamesRequest, APIListActiveGamesResponse, APIListFinishedGamesRequest, APIListFinishedGamesResponse } from "../../model/schema/rest/GamesListing.schema";
import { ProfileDataProvider } from "../../providers/ProfileData.provider";
import { DEFAULT_LIST_FINISHED_GAMES_LIMIT, MAX_LIST_FINISHED_GAMES_LIMIT } from "../../constants/GamesListing.constants";
import { FriendListProvider } from "../../providers/FriendLists.provider";
import { GameNotFoundError } from "../../types/errors/GameAccessibility.errors";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { hydrateMovesHistoryWithClockData } from "../../modules/game/gamemode_helpers/MovesHistory.helpers";
import { APIGameHistoryImportRequest, APIGameHistoryImportResponse } from "../../model/schema/rest/GameHistory.schema";
import { WrongMoveError } from "../../types/errors/WrongMove.errors";


@Controller('game')
@ApiTags('Games lists & History')
export class GamesListingController {

    constructor(
        private games: GameFlowHandlersProvider,
        private friends: FriendListProvider,
        private profiles: ProfileDataProvider,
    ){}

    @Get('list_active')
    @ApiOperation({ summary: 'List currently ongoing chess games' })
    @UseJWT()
    @RateLimit(10)
    @ApiQuery({
        type: () => APIListActiveGamesRequest,
        description: 'List currently unfinished games that a user participates in'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIListActiveGamesResponse,
        description: 'Successfully obtained list of active games'
    })
    async listActiveGames(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIListActiveGamesRequest>,
        @Res() response: Response<APIListActiveGamesResponse | GenericAPIError>
    ){

        try {

            const games = await this.games.listActiveGames(
                +request.params.authData.userId, ['online', 'private']
            )

            return response.status(HttpStatus.OK).json({ success: true, games })

        } catch(ex) {

            const { message, stack } = ex as Error
            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    private async checkAllowedGamesListingByPrivacySetting(userId: number, requestedUserId: number) {

        if(userId == requestedUserId) return true;

        const setting = await this.profiles.getProfileSetting(+userId, 'showRecentGames')

        if(!setting) return true

        switch(true) {

            case setting.value == 'always': return true;
            case setting.value == 'never': return false;
            case setting.value == 'friends':
                return (await this.friends.getFriendshipStatus(userId, requestedUserId)).isFriend
            default: return true 

        }
        
    }

    @Get('list_finished')
    @ApiOperation({ summary: 'List finished multiplayer games'})
    @UseJWT()
    @RateLimit(20)
    @ApiQuery({
        type: () => APIListFinishedGamesRequest,
        description: 'List finished multiplayer games'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIListFinishedGamesResponse,
        description: 'Successfully obtained list of finished games'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'Games listing not allowed according to target user privacy settings'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async listFinishedGames(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIListFinishedGamesRequest>,
        @Res() response: Response<APIListFinishedGamesResponse | GenericAPIError>
    ){

        try {
            
            let { limit, page, userId } = request.query

            if(!userId) userId = request.params.authData.userId

            const allowed = await this.checkAllowedGamesListingByPrivacySetting(+userId, +request.params.authData.userId)

            if(!allowed) return response.status(HttpStatus.FORBIDDEN)
                .json({ success: false, error: 'This player has hidden his game archive' })

            if(!limit) limit = DEFAULT_LIST_FINISHED_GAMES_LIMIT.toString()
            else if (!+limit)
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid parameter "limit": must be numeric, got '+limit })
            else if(+limit > MAX_LIST_FINISHED_GAMES_LIMIT)
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Exceeded maximum allowed list limit of '+MAX_LIST_FINISHED_GAMES_LIMIT+' entries per page' })

            if(!page) page = '0'
            else if (!+page && +page !== 0)
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid parameter "page": must be numeric, got '+page })

            const games = await this.games.listFinishedGames(+userId, +limit, +page, true, ['online', 'private']),
                total = await this.games.getTotalFinishedGames(+userId, true, ['online', 'private'])

            return response.status(HttpStatus.OK)
                .json({ success: true, games, total, page: +page })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })
            
        }

    }

    @Get('history')
    @ApiOperation({ summary: 'Get game moves history' })
    @UseJWT()
    @ApiQuery({
        type: () => APIGetGameHistoryRequest,
        description: 'Get game moves history'
    })
    @ApiResponse({
        type: () => APIGetGameHistoryResponse,
        status: HttpStatus.OK,
        description: 'Successfully obtained game moves history'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_FOUND,
        description: 'Game not found'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getGameHistory(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetGameHistoryRequest>,
        @Res() response: Response<APIGetGameHistoryResponse | GenericAPIError>
    ){

        try {

            const { gameId } = request.query,
                userId = +request.query.userId! || +request.params.authData.userId

            if(!+gameId) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: 'Invalid "gameId" parameter: '+gameId })

            const game = await this.games.getGame(+gameId)

            const history = await this.games.getHistory(+gameId),
                result = await this.games.getGameResult(userId, +gameId, false)

            return response.status(HttpStatus.OK).json({
                success: true,
                history: hydrateMovesHistoryWithClockData(game, history),
                result,
                createdAt: game.createdAt
            })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof GameNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message });

            } 

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }
    @Post('history/import')
    @ApiOperation({ summary: 'Import game history from list of moves' })
    @UseJWT()
    @ApiBody({
        type: () => APIGameHistoryImportRequest,
        description: 'Import game history from list of moves'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.FORBIDDEN,
        description: 'Prodived game mode does not support history import'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.PRECONDITION_FAILED,
        description: 'Invalid moves provided, either by notation, or by game rules'
    })
    @ApiResponse({
        type: () => APIGameHistoryImportResponse,
        status: HttpStatus.OK,
        description: 'Successfully imported game history'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async importHistory(
        @Req() request: Request<AuthRouteParams, unknown, APIGameHistoryImportRequest>,
        @Res() response: Response<APIGameHistoryImportResponse | GenericAPIError>
    ) {
        try {
            const { userId } = request.params.authData;
            const { moves, mode, color, rating } = request.body;

            if (!Array.isArray(moves) || moves.length === 0) {
                return response.status(HttpStatus.BAD_REQUEST).json({
                    success: false,
                    error: 'Moves array must not be empty'
                });
            }

            const game = await this.games.createImportedGame(+userId, mode, moves, color, rating);

            return response.status(HttpStatus.OK).json({
                success: true,
                id: game.id
            });

        } catch (ex) {
            const { message, stack } = ex as Error;

            switch(true) {

                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.FORBIDDEN).json({
                        success: false,
                        error: message
                    });
                case ex instanceof WrongMoveError:
                    return response.status(HttpStatus.PRECONDITION_FAILED).json({
                        success: false,
                        error: message
                    })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
                success: false,
                error: message
            });
        }
    }




    @Get('history/export')
    @ApiOperation({ summary: 'Export game history as complete PDN notation document' })
    @ApiQuery({
        type: () => APIGetGameHistoryRequest,
        description: 'Export game history as complete PDN notation document'
    })
    @ApiProduces('text/plain')
    @ApiResponse({
        type: String,
        status: HttpStatus.OK,
        schema: {
            type: 'string',
            description: 'Successfully produced PDN document with full game history'
        }
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async exportHistory(
        @Req() request: Request<unknown, unknown, unknown, APIGetGameHistoryRequest>,
        @Res() response: Response<string>
    ){

        try {

            const { gameId } = request.query

            if(!+gameId) return response.status(HttpStatus.BAD_REQUEST)
                .type('text/plain').send('Invalid "gameId" parameter: '+gameId)

            const result = await this.games.exportHistory(+gameId)

            return response.status(HttpStatus.OK).type('text/plain').send(result)

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof GameNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND).type('text/plain')
                        .send(message);
                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST).type('text/plain')
                        .send(message);

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).type('text/plain')
                .send(stack || message)

        }

    }
    
}