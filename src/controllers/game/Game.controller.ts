import { Controller, Get, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { GameFlowHandlersProvider } from "../../providers/GameFlowHandlers.provider";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { APIGameMoveRequestBody, APIGameMoveResponseBody, APIGameResignRequestBody, APIGameResignResponseBody, APIGetClockConfigRequest, APIGetClockConfigResponse, APIGetGameBoardQuery, APIGetGameBoardResponseBody, APIGetGameClockRequest, APIGetGameClockResponse, APIGetGamePlayersRequest, APIGetGamePlayersResponse, APIGetGameResultRequest, APIGetGameResultResponse } from "../../model/schema/rest/GameFlow.schema";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { UnexpectedBoardStateError, WrongMoveError } from "../../types/errors/WrongMove.errors";
import { GameFinishedError, GameNotFoundError, NotGameParticipantError } from "../../types/errors/GameAccessibility.errors";
import { ProfileDataProvider } from "../../providers/ProfileData.provider";
import { GameClockFrozenError } from "../../types/errors/GameClock.errors";
import { AccessBlockedError, AccessDeniedError } from "../../types/errors/Access.errors";
import { DesksProvider } from "../../providers/Desks.provider";
import { ClockInitialTimePerGamemode } from "../../constants/ClocksControl.constants";
import { UserRestrictionsProvider } from "../../providers/UserRestrictions.provider";


@Controller('game')
@ApiTags('Gameplay')
export class GameFlowController {

    constructor(
        private games: GameFlowHandlersProvider,
        private desks: DesksProvider,
        private restrictions: UserRestrictionsProvider,
        private profiles: ProfileDataProvider
    ){}

    @Post('move')
    @ApiOperation({ summary: 'Make move in a chess game' })
    @UseJWT()
    @ApiBody({
        type: () => APIGameMoveRequestBody,
        description: 'Make move in game'
    })
    @ApiResponse({
        type: () => APIGameMoveResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully made a valid move'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        description: 'Wrong move made according to game rules or scenario moves sequence',
        status: HttpStatus.NOT_ACCEPTABLE
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.PRECONDITION_FAILED,
        description: 'Game has been finished already'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.FORBIDDEN,
        description: 'Player is not allowed to make any moves in the game (not game participant or game clock is frozen)'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_FOUND,
        description: 'Game with specified ID has not been found'
    })
    @GenericBadRequestResponse()
    @RateLimit(60)
    @ServerErrorResponse()
    async makeMove(
        @Req() request: Request<AuthRouteParams, unknown, APIGameMoveRequestBody, unknown>,
        @Res() response: Response<APIGameMoveResponseBody | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { gameId, move } = request.body

            await this.restrictions.verifyUserNotBanned(+userId)

            const board = await this.games.makeMove(+userId, gameId, move)

            return response.status(HttpStatus.OK)
                .json({
                    success: true,
                    fen: board
                })
            
        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true){
                case ex instanceof WrongMoveError:
                    return response.status(HttpStatus.NOT_ACCEPTABLE)
                        .json({ success: false, error: message });
                case ex instanceof NotGameParticipantError:
                case ex instanceof GameClockFrozenError:
                    return response.status(HttpStatus.FORBIDDEN)
                        .json({ success: false, error: message });
                case ex instanceof GameFinishedError:
                    return response.status(HttpStatus.PRECONDITION_FAILED)
                        .json({ success: false, error: message })
                case ex instanceof GameNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })
                case ex instanceof AccessBlockedError:
                    return response.status(HttpStatus.UNAUTHORIZED)
                        .json({ success: false, error: message })
            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('board')
    @ApiOperation({ summary: 'Get chess game board state, current user\'s playside and list of available next moves' })
    @UseJWT()
    @RateLimit(100)
    @ApiQuery({
        type: () => APIGetGameBoardQuery,
        description: 'Get current board state and moves history for a game'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIGetGameBoardResponseBody,
        description: 'Successfully obtained game board state & moves history'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'User is not a participant of requested game'
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        type: () => GenericAPIError,
        description: 'Game with specified ID does not exist'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getBoard(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetGameBoardQuery>,
        @Res() response: Response<APIGetGameBoardResponseBody | GenericAPIError>
    ){

        try {

            const { gameId } = request.query,
                { userId } = request.params.authData

            if(!+gameId) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: 'Invalid gameId: '+gameId })

            await this.restrictions.verifyUserNotBanned(+userId)

            const playside = await this.games.getPlaySide(+userId, +gameId)

            if(!playside) return response.status(HttpStatus.FORBIDDEN)
                .json({ success: false, error: 'Not game participant' })

            const [board, history] = await Promise.all([
                this.games.getBoard(+gameId),
                this.games.getHistory(+gameId)
            ])

            const moves = this.games.getValidMoves(board, history, playside)

            return response.status(HttpStatus.OK).json({
                success: true,
                fen: board,
                playside, moves
            })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof UnexpectedBoardStateError:
                    return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .json({ success: false, error: message, stack })
                case ex instanceof GameNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })
                case ex instanceof AccessBlockedError:
                    return response.status(HttpStatus.UNAUTHORIZED)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('resign')
    @ApiOperation({ summary: 'Resign from a game (surrender)' })
    @UseJWT()
    @RateLimit(10)
    @ApiBody({
        type: () => APIGameResignRequestBody,
        description: 'Resign from a currently played game'
    })
    @ApiResponse({
        type: () => APIGameResignResponseBody,
        description: 'Successfully resigned from a currently played game',
        status: HttpStatus.OK
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.FORBIDDEN,
        description: 'Player is not a game participant or has already resigned, or a game has been finished already'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async resign(
        @Req() request: Request<AuthRouteParams, unknown, APIGameResignRequestBody, unknown>,
        @Res() response: Response<APIGameResignResponseBody | GenericAPIError>
    ){

        try {

            const { gameId } = request.body
            if(!+gameId) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: 'Invalid game ID: '+gameId})

            await this.games.resign(gameId, +request.params.authData.userId)

            return response.status(HttpStatus.OK).json({success: true})

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof NotGameParticipantError:
                    return response.status(HttpStatus.FORBIDDEN)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('players')
    @ApiOperation({ summary: 'Get players participating in a game'})
    @UseJWT()
    @RateLimit(30)
    @ApiQuery({
        type: () => APIGetGamePlayersRequest,
        description: 'Get players participating in a game'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIGetGamePlayersResponse,
        description: 'Successfully obtained participating players list'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getPlayersOfGame(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetGamePlayersRequest>,
        @Res() response: Response<APIGetGamePlayersResponse | GenericAPIError>
    ){

        try {

            const { gameId } = request.query

            if(!gameId) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: `Parameter "gameId" is not provided or is an invalid number`})

            const pog = await this.games.getAllPlayers(+gameId),
                profiles = await this.profiles.getProfilesByIds(pog.map(player => player.userId)),
                extended = await this.profiles.getExtendedProfiles(profiles),
                players = await Promise.all(pog.map(async p => {
                    const position = p.position,
                    extended_profile = extended.find(profile => profile.profile.userId == p.userId)!
                    const { desk_id, wins } = await this.desks.getActiveDesk(p.userId)
                    return { position, extended_profile, desk: { desk_id, wins } }
                }))

            return response.status(HttpStatus.OK)
                .json({ success: true, players })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('clock')
    @ApiOperation({ summary: 'Get clocks data from a chess game' })
    @RateLimit(20)
    @ApiQuery({
        type: () => APIGetGameClockRequest,
        description: 'Get clock data of a game'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIGetGameClockResponse,
        description: 'Successfully obtained existing clock data'
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        type: () => GenericAPIError,
        description: 'Could not get clocks data for a game. It can be a finished game, '+
        'or a game that does not imply time controls, or non-existing game'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getGameClock(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetGameClockRequest>,
        @Res() response: Response<APIGetGameClockResponse | GenericAPIError>
    ){

        try {

            const { gameId } = request.query,
                clock = await this.games.getClock(+gameId)

            if(!clock) return response.status(HttpStatus.NOT_FOUND)
                .json({ success: false, error: 'Game #'+gameId+' does not have currently running time control'})

            return response.status(HttpStatus.OK)
                .json({ success: true, clock })
                

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {
                case ex instanceof GameNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message });
                default:
                    return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .json({ success: false, error: message, stack })
            }

        }

    }

    @Get('clock/config')
    @ApiOperation({ summary: 'Get game clock configuration' })
    @ApiQuery({
        type: () => APIGetClockConfigRequest,
        description: 'Get game clock configuration'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Successfully obtained game clock configuration',
        type: () => APIGetClockConfigResponse
    })
    async getgameClockConfig(){

        return { success: true, config: ClockInitialTimePerGamemode }

    }

    @Get('result')
    @UseJWT()
    @ApiOperation({ summary: 'Get finished game result of a participated game' })
    @ApiQuery({
        type: () => APIGetGameResultRequest,
        description: 'Get finished game result of a participated game'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIGetGameResultResponse,
        description: 'Successfully obtained finished game result'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'Requester is not a participant of a game'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getGameResult(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetGameResultRequest>,
        @Res() response: Response<APIGetGameResultResponse | GenericAPIError>
    ){

        try {

            const userId = +request.query.userId! ||  +request.params.authData.userId,
                { gameId } = request.query

            if(!+gameId) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: 'Invalid "gameId" parameter: '+gameId})

            const result = await this.games.getGameResult(+userId, +gameId, false)

            return response.status(HttpStatus.OK).json({ success: true, result })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.FORBIDDEN)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }




}