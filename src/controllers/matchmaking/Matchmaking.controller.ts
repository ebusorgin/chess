import { Controller, Get, Head, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { MatchmakingProvider } from "../../providers/Matchmaking.provider";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { APIMatchmakingAccessibilityCheckRequest, APIMatchmakingAccessibilityCheckResponse, APIMatchmakingCancelSeekRequest, APIMatchmakingCancelSeekResponse, APIMatchmakingFindGameInterruptResponse, APIMatchmakingFindGameRequest, APIMatchmakingFindGameResponse } from "../../model/schema/rest/Matchmaking.schema";
import { GenericAPIError, GenericBadRequestResponse, GenericPaywallLimitResponse, GenericRateLimitedResponse, PaywallResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { PaywallPermissionError } from "../../types/model/Paywall.model";
import { RequestLimitError } from "../../types/errors/RequestLimit.errors";
import { UserRestrictionsProvider } from "../../providers/UserRestrictions.provider";
import { AccessBlockedError } from "../../types/errors/Access.errors";


@Controller('mm')
@ApiTags('Matchmaking')
export class MatchmakingController {

    constructor(
        private restrictions: UserRestrictionsProvider,
        private mm: MatchmakingProvider
    ){}

    @Get('find_game/is_available')
    @ApiOperation({ summary: 'Check availability of matchmaking seek operation for player' })
    @UseJWT()
    @RateLimit(5)
    @ApiQuery({
        type: () => APIMatchmakingAccessibilityCheckRequest,
        description: 'Check matchmaking seek availability'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIMatchmakingAccessibilityCheckResponse,
        description: 'Matchmaking seek is accessible'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async checkSeekAvailability(
        @Req() request: Request<AuthRouteParams, unknown, unknown, unknown>,
        @Res() response: Response
    ){

        try {

            const { userId } = request.params.authData

            await this.restrictions.verifyUserNotBanned(+userId)
            
            const [interruptLock, paywallLock] = await Promise.all([
                    this.mm.checkInterruptLocks(+userId),
                    this.mm.checkPaywallLock(+userId)
                ])

            if(interruptLock) return response.status(HttpStatus.OK)
                .json({ success: true, available: false, reason: 'frequent_leaves', retryAfter: interruptLock })

            if(paywallLock) return response.status(HttpStatus.OK)
                .json({ success: true, available: false, reason: 'paywall', retryAfter: paywallLock })

            return response.status(HttpStatus.OK).json({ success: true, available: true, reason: '', retryAfter: 0 })

        } catch(ex) {

            const { message, stack } = (ex as Error)

            switch(true) {
                case ex instanceof AccessBlockedError:
                    return response.status(HttpStatus.UNAUTHORIZED)
                        .json({ success: false, error: message })
            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, error: stack })

        }

    }

    @Get('find_game')
    @ApiOperation({ summary: 'Find an opponent for multiplayer chess game' })
    @UseJWT()
    @RateLimit(5)
    @ApiQuery({
        type: () => APIMatchmakingFindGameRequest,
        description: 'Find a matchmaking game'
    })
    @ApiResponse({
        type: () => APIMatchmakingFindGameResponse,
        status: HttpStatus.OK,
        description: 'Successfully found a matchmaking game'
    })
    @ApiResponse({
        type: () => APIMatchmakingFindGameInterruptResponse,
        status: HttpStatus.GONE,
        description: 'Game seek process interrupted by another call'
    })
    @ApiResponse({
        status: HttpStatus.PRECONDITION_FAILED,
        type: () => GenericRateLimitedResponse,
        description: 'Match seek temporarily blocked due to frequent leave from previous games'
    })
    @PaywallResponse()
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async findGame(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIMatchmakingFindGameRequest>,
        @Res() response: Response<
            APIMatchmakingFindGameResponse | 
            APIMatchmakingFindGameInterruptResponse | 
            GenericAPIError |
            GenericRateLimitedResponse |
            GenericPaywallLimitResponse
        >
    ){

        try {

            let resolved = false

            const { userId } = request.params.authData

            await this.restrictions.verifyUserNotBanned(+userId)

            const sub = await this.mm.findGame(+userId)
                
            sub.subscribe(({ gameId, cancel }) => {
                
                resolved = true
                if(cancel) return response.status(HttpStatus.GONE)
                    .json({ success: false, error: 'Game seek interrupted' })

                response.status(HttpStatus.OK).json({ success: true, gameId })

            }).unsubscribe

            request.socket.on('close', () => {
                if(!resolved) this.mm.stopGameSeek(+userId)
            })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof PaywallPermissionError:
                    return response.status(HttpStatus.PAYMENT_REQUIRED)
                        .json({ success: false, error: message, retryIn: ex.retryIn })
                case ex instanceof RequestLimitError:
                    return response.status(HttpStatus.PRECONDITION_FAILED)
                        .json({
                            success: false,
                            error: 'Online play is temporarily unavailable due to frequent game cancellations',
                            retryIn: ex.retryIn
                        })
                case ex instanceof AccessBlockedError:
                    return response.status(HttpStatus.UNAUTHORIZED)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('cancel_seek')
    @ApiOperation({ summary: 'Cancel currently pending multiplayer game search' })
    @UseJWT()
    @RateLimit(60)
    @ApiBody({
        type: () => APIMatchmakingCancelSeekRequest,
        description: 'Cancel game seek. '+
        'Can be used as alternative to normal game seek interruption by closing connection for a seek request. '+
        'In case of using this method, currently pending game seek request will end with HTTP code '+HttpStatus.GONE
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIMatchmakingCancelSeekResponse
    })
    @ServerErrorResponse()
    async cancelGameSeek(
        @Req() request: Request<AuthRouteParams, unknown, APIMatchmakingCancelSeekRequest, unknown>,
        @Res() response: Response<APIMatchmakingCancelSeekResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData

            await this.mm.stopGameSeek(+userId)

            return response.status(HttpStatus.OK).json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, error: message, stack })

        }
    }

}