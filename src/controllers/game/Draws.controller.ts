import { Controller, HttpException, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { APIDrawAcceptRequest, APIDrawAcceptResponse, APIDrawDeclineRequest, APIDrawDeclineResponse, APIDrawOfferRequest, APIDrawOfferResponse } from "../../model/schema/rest/Draws.schema";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { GameDrawHandlersProvider } from "../../providers/GameDrawHandlers.provider";
import { DrawRequestAlreadySentError, DrawRequestInvalidatedError, DrawRequestNotFoundError } from "../../types/errors/Draws.errors";
import { GameFinishedError, GameModeConditionError, NotGameParticipantError } from "../../types/errors/GameAccessibility.errors";

@Controller('game')
@ApiTags('Gameplay')
export class GameDrawsController {

    constructor(
        private draws: GameDrawHandlersProvider
    ){}

    @Post('draw/offer')
    @ApiOperation({ summary: 'Offer draw to opponent in a multiplayer game' })
    @UseJWT()
    @RateLimit(10)
    @ApiBody({
        type: () => APIDrawOfferRequest,
        description: 'Offer draw to opponent in multiplayer game'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIDrawOfferResponse,
        description: 'Successfully sent draw request to opponent'
    })
    @ApiResponse({
        status: HttpStatus.PRECONDITION_FAILED,
        type: () => GenericAPIError,
        description: 'Game mode does not allow draws on agreement (e.g. AI or scenario game)'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'User is not a game participant, so cannot offer, accept or decline draw requests in it'
    })
    @ApiResponse({
        status: HttpStatus.CONFLICT,
        type: () => GenericAPIError,
        description: 'Game does not allow draw offers at current position. '+
            'This would mean there is already a pending or invalidated draw request associated with current game board state, '+
            'or a game has already been finished'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async offerDraw(
        @Req() request: Request<AuthRouteParams, unknown, APIDrawOfferRequest, unknown>,
        @Res() response: Response<APIDrawOfferResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData

            await this.draws.issueDrawRequest(+userId, +request.body.gameId)

            return response.status(HttpStatus.OK)
                .json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof GameModeConditionError:
                    return response.status(HttpStatus.PRECONDITION_FAILED)
                        .json({ success: false, error: message })

                case ex instanceof DrawRequestInvalidatedError:
                case ex instanceof DrawRequestAlreadySentError:
                case ex instanceof GameFinishedError:
                    return response.status(HttpStatus.CONFLICT)
                        .json({ success: false, error: message })
                        
                case ex instanceof NotGameParticipantError:
                    return response.status(HttpStatus.FORBIDDEN)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('draw/accept')
    @ApiOperation({ summary: 'Accept draw offer received from opponent' })
    @UseJWT()
    @ApiBody({
        type: () => APIDrawAcceptRequest,
        description: 'Accept incoming draw request from opponent'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIDrawAcceptResponse,
        description: 'Draw has been accepted and game should finish with draw status now'
    })
    @ApiResponse({
        status: HttpStatus.PRECONDITION_FAILED,
        type: () => GenericAPIError,
        description: 'Game mode does not allow draws on agreement (e.g. AI or scenario game)'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'User is not a game participant, so cannot offer, accept or decline draw requests in it'
    })
    @ApiResponse({
        status: HttpStatus.GONE,
        type: () => GenericAPIError,
        description: 'Draw request has been expired, e.g. due to another move made after it was issued, '+
            'or invalidated as previously accepted or declined, or a game has been already finished'
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        type: () => GenericAPIError,
        description: 'There is no draw request to decline, as opponent has not sent any draw offers at current game position'
    })
    async acceptDrawOffer(
        @Req() request: Request<AuthRouteParams, unknown, APIDrawAcceptRequest, unknown>,
        @Res() response: Response<APIDrawAcceptResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData

            await this.draws.acceptDrawRequest(+userId, +request.body.gameId, true)

            return response.status(HttpStatus.OK)
                .json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof GameModeConditionError:
                    return response.status(HttpStatus.PRECONDITION_FAILED)
                        .json({ success: false, error: message })

                case ex instanceof DrawRequestInvalidatedError:
                case ex instanceof GameFinishedError:
                    return response.status(HttpStatus.GONE)
                        .json({ success: false, error: message })

                case ex instanceof DrawRequestNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })
                        
                case ex instanceof NotGameParticipantError:
                    return response.status(HttpStatus.FORBIDDEN)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('draw/decline')
    @ApiOperation({ summary: 'Decline draw offer receied from opponent' })
    @UseJWT()
    @ApiBody({
        type: () => APIDrawDeclineRequest,
        description: 'Decline draw offer received from opponent'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIDrawDeclineResponse,
        description: 'Successfully declined opponent\'s draw request and blocked him from sending them again at current game position.'
    })
    @ApiResponse({
        status: HttpStatus.PRECONDITION_FAILED,
        type: () => GenericAPIError,
        description: 'Game mode does not allow draws on agreement (e.g. AI or scenario game)'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'User is not a game participant, so cannot offer, accept or decline draw requests in it'
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        type: () => GenericAPIError,
        description: 'There is no opponent\'s draw request associated with current game position. '+
            'This would mean that opponent has not sent any draw requests, '+
            'or a pending draw offer has been invalidated as previously accepted or declined. '+
            'Also, this could mean that a a current pending draw request was issued by the same player who tries to decline it.'
    })
    @ApiResponse({
        status: HttpStatus.GONE,
        type: () => GenericAPIError,
        description: 'Currently requested draw has been invalidated due to another move made in a game after it, or a game has finished'
    })
    async declineDrawOffer(
        @Req() request: Request<AuthRouteParams, unknown, APIDrawDeclineRequest, unknown>,
        @Res() response: Response<APIDrawDeclineResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData

            await this.draws.declineDrawRequest(+userId, +request.body.gameId)

            return response.status(HttpStatus.OK)
                .json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof DrawRequestNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })

                case ex instanceof DrawRequestInvalidatedError:
                case ex instanceof GameFinishedError:
                    return response.status(HttpStatus.GONE)
                        .json({ success: false, error: message })
                        
                case ex instanceof NotGameParticipantError:
                    return response.status(HttpStatus.FORBIDDEN)
                        .json({ success: false, error: message })

                case ex instanceof GameModeConditionError:
                    return response.status(HttpStatus.PRECONDITION_FAILED)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}