import { Controller, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { APIAcceptGameInviteRequest, APIAcceptGameInviteResponse, APICancelOutgoingPendingInvitesRequest, APICancelOutgoingPendingInvitesResponse, APICreateGameInviteRequest, APICreateGameInviteResponse, APIRejectGameInviteRequest, APIRejectGameInviteResponse, APISendAwaitedGameInviteResponse, APISendGameInviteRequest, APISendGameInviteResponse } from "../../model/schema/rest/GameInvites.schema";
import { GenericAPIError, GenericAPISuccessResponse, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { GameNotFoundError, PlayingOtherGameError } from "../../types/errors/GameAccessibility.errors";
import { PrivateGameHandlersProvider } from "../../providers/PrivateGames.provider";
import { AlreadyExistsError, RecordExpiredError, RecordInvalidatedError } from "../../types/errors/Idempotence.errors";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { AccessBlockedError, AccessSettingsViolationError } from "../../types/errors/Access.errors";
import { UserRestrictionsProvider } from "../../providers/UserRestrictions.provider";


@Controller('game')
@ApiTags('Game invitations')
export class GameInvitesController {

    constructor(
        private restrictions: UserRestrictionsProvider,
        private games: PrivateGameHandlersProvider
    ){}

    @Post('invite/create')
    @ApiOperation({ summary: 'Create private game invitation '})
    @UseJWT()
    @ApiBody({
        type: () => APICreateGameInviteRequest,
        description: 'Create private game invitation'
    })
    @ApiResponse({
        type: () => APICreateGameInviteResponse,
        status: HttpStatus.OK,
        description: 'Successfully created private game invitation & generated invite token'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async createInvitation(
        @Req() request: Request<AuthRouteParams, unknown, APICreateGameInviteRequest, unknown>,
        @Res() response: Response<APICreateGameInviteResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { playAs } = request.body

            if(['w', 'b', 'any'].indexOf(playAs) == -1)
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid "playAs" parameter: '+playAs})
            
            const { token } = await this.games.createInvitation(+userId, playAs)

            return response.status(HttpStatus.OK).json({ success: true, token })
            
        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof GameNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('invite/accept')
    @ApiOperation({ summary: 'Accept private game invitation' })
    @UseJWT()
    @ApiBody({
        type: () => APIAcceptGameInviteRequest,
        description: 'Accept private game invitation'
    })
    @ApiResponse({
        type: () => APIAcceptGameInviteResponse,
        status: HttpStatus.OK,
        description: 'Successfully accepted game invitation & created a private game'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_FOUND,
        description: 'An invitation has not been found or a token contains non-existing issuer ID'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.GONE,
        description: 'An invitation has already been accepted or rejected'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_ACCEPTABLE,
        description: 'Invitation has been expired'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async acceptInvitation(
        @Req() request: Request<AuthRouteParams, unknown, APIAcceptGameInviteRequest, unknown>,
        @Res() response: Response<APIAcceptGameInviteResponse | GenericAPIError>
    ) {

        try {

            const { userId } = request.params.authData,
                { token } = request.body

            if(typeof(token) != 'string' || token == '')
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid "token" parameter: '+token })

            await this.restrictions.verifyUserNotBanned(+userId)

            const game = await this.games.acceptInvitation(+userId, token)

            return response.status(HttpStatus.OK).json({ success: true, gameId: game.id })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof GameNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })
                case ex instanceof RecordInvalidatedError:
                    return response.status(HttpStatus.GONE)
                        .json({ success: false, error: message })
                case ex instanceof RecordExpiredError:
                    return response.status(HttpStatus.NOT_ACCEPTABLE)
                        .json({ success: false, error: message })
                case ex instanceof AccessBlockedError:
                    return response.status(HttpStatus.UNAUTHORIZED)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('invite/reject')
    @ApiOperation({ summary: 'Reject private game invitation received from another player' })
    @UseJWT()
    @ApiBody({
        type: () => APIRejectGameInviteRequest,
        description: 'Reject private game invitation'
    })
    @ApiResponse({
        type: () => APIRejectGameInviteResponse,
        status: HttpStatus.OK,
        description: 'Successfully rejected game invitation'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_FOUND,
        description: 'An invitation has not been found or a token contains non-existing issuer ID'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.GONE,
        description: 'An invitation has already been accepted or rejected'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_ACCEPTABLE,
        description: 'Invitation has been expired'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async rejectInvitation(
        @Req() request: Request<AuthRouteParams, unknown, APIRejectGameInviteRequest, unknown>,
        @Res() response: Response<APIRejectGameInviteResponse | GenericAPIError>
    ) {

        try {

            const { userId } = request.params.authData,
                { token } = request.body

            if(typeof(token) != 'string' || token == '')
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid "token" parameter: '+token })

            await this.games.rejectInvitation(token, +userId)

            return response.status(HttpStatus.OK).json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof GameNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })
                case ex instanceof RecordInvalidatedError:
                    return response.status(HttpStatus.GONE)
                        .json({ success: false, error: message })
                case ex instanceof RecordExpiredError:
                    return response.status(HttpStatus.NOT_ACCEPTABLE)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('invite/send_await')
    @RateLimit(2, 10_000)
    @ApiOperation({ summary: 'Send private game invitation internally to specific user and wait for response' })
    @UseJWT()
    @ApiBody({
        type: () => APISendGameInviteRequest,
        description: 'Send private game invitation. This is a long-polling request, response is delivered at invite approval, rejection or expiry'
    })
    @ApiResponse({
        type: () => APISendAwaitedGameInviteResponse,
        status: HttpStatus.OK,
        description: 'Successfully created private game invitation & generated invite token'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.CONFLICT,
        description: 'Invited user is busy playing another game'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_ACCEPTABLE,
        description: 'Request initiator is busy playing another game'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.PRECONDITION_FAILED,
        description: 'Invitation recipient already has another active game invite request from sender'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.FORBIDDEN,
        description: 'Invitation receiver has restricted access for inbound game invites in privacy settings'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async sendAwaitedInvitation(
        @Req() request: Request<AuthRouteParams, unknown, APISendGameInviteRequest, unknown>,
        @Res() response: Response<APISendAwaitedGameInviteResponse | GenericAPIError>
    ) {

        try {

            const { userId } = request.params.authData,
                to = request.body.userId,
                { playAs } = request.body

            if(typeof(to) != 'number' || !to)
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid `userId` parameter: expected numeric, got '+typeof(to)+' '+to})

            if(to.toString() == userId.toString())
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Cannot send awaiting game invites to self' })

            if(['w', 'b', 'any'].indexOf(playAs) == -1)
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid `playAs` parameter: expected w/b/any, got '+typeof(playAs)+' '+playAs})

            await this.restrictions.verifyUserNotBanned(+userId)

            let resolved = false

            request.socket.on('close', () => {
                if(!resolved) this.games.cancelOutgoingInvitations(+userId)
            })

            let { token, isMutual, gameId } = await this.games.sendInvitation(+userId, to, playAs)

            if(isMutual) return response.status(HttpStatus.OK).json({ success: true, type: 'accepted', gameId })

            let waitResponse = await this.games.waitForInvitationResponse(token)
            resolved = true

            return response.status(HttpStatus.OK).json({ success: true, type: waitResponse.type, gameId: waitResponse.gameId })


        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof PlayingOtherGameError:
                    return response.status(
                        ex.self ? HttpStatus.NOT_ACCEPTABLE : HttpStatus.CONFLICT
                    ).json({ success: false, error: ex.self?'You have an unfinished match':'This player is currently playing in another match' })
                case ex instanceof AlreadyExistsError:
                    return response.status(HttpStatus.PRECONDITION_FAILED)
                        .json({ success: false, error: 'This player is currently playing in another match' })
                case ex instanceof AccessSettingsViolationError:
                    return response.status(HttpStatus.FORBIDDEN)
                        .json({ success: false, error: 'This player does not accept play requests' })
                case ex instanceof AccessBlockedError:
                    return response.status(HttpStatus.UNAUTHORIZED)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('invite/cancel_awaiting')
    @ApiOperation({ summary: 'Cancel all pending outgoing game invitations issued by send_await' })
    @UseJWT()
    @RateLimit(2, 10_000)
    @ApiBody({
        type: () => APICancelOutgoingPendingInvitesRequest,
        description: 'Cancel all pending outgoing game invitations'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APICancelOutgoingPendingInvitesResponse,
        description: 'Successfully cancelled all pending outgoing game invitations'
    })
    @ServerErrorResponse()
    async cancelAwaitingInvitation(
        @Req() request: Request<AuthRouteParams, unknown, APICancelOutgoingPendingInvitesRequest, unknown>,
        @Res() response: Response<APICancelOutgoingPendingInvitesResponse | GenericAPIError>
    ) {

        try {

            const { userId } = request.params.authData

            await this.games.cancelOutgoingInvitations(+userId)

            return response.status(HttpStatus.OK).json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}