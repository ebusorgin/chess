import { Controller, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { APIExternalTokenAuthRequestBody, APIExternalTokenAuthResponseBody } from "../../model/schema/rest/APIAuth.schema";
import { FirebaseAuthProvider } from "../../providers/auth/FirebaseAuth.provider";
import { Request, Response } from "express";
import { GenericAPIError, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { createJWTAuthToken } from "../../providers/guards/JWTAuth.provider";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { ExternalAuthTokenInvalidError, ExternalAuthVerificationError } from "../../types/errors/Auth.errors";
import { AccessBlockedError, AccessDeniedError } from "../../types/errors/Access.errors";


@Controller('auth')
@ApiTags('Authentication')
export class FirebaseAuthController {

    constructor(
        private firebase: FirebaseAuthProvider
    ){}

    @Post('firebase')
    @ApiOperation({ summary: 'Authenticate using Firebase auth token' })
    @ApiBody({
        type: () => APIExternalTokenAuthRequestBody,
        description: 'Authenticate using Firebase token'
    })
    @ApiResponse({
        type: () => APIExternalTokenAuthResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully authenticated with Firebase token'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.UNAUTHORIZED,
        description: 'Failed to decode external auth provider token. See `error` response property for more info'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        description: 'User has been blocked (banned)',
        status: HttpStatus.FORBIDDEN
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_FOUND,
        description: 'User profile has been removed'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.PRECONDITION_FAILED,
        description: 'External credentials verification required (e.g. email)'
    })
    @RateLimit(10)
    @ServerErrorResponse()
    async authFirebase(
        @Req() request: Request<unknown, unknown, APIExternalTokenAuthRequestBody, unknown>,
        @Res() response: Response<APIExternalTokenAuthResponseBody | GenericAPIError>
    ){

        try {

            const { token } = request.body

            if(!token || typeof(token) != 'string')
                throw new ExternalAuthTokenInvalidError('Request body does not contain valid `token` property')

            const userId = await this.firebase.authenticateWithToken(token),
                accessToken = createJWTAuthToken(userId.toString())

            return response.status(HttpStatus.OK)
                .json({ success: true, accessToken, userId })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof ExternalAuthTokenInvalidError:
                    return response.status(HttpStatus.UNAUTHORIZED)
                        .json({ success: false, error: message })
                case ex instanceof ExternalAuthVerificationError:
                    return response.status(HttpStatus.PRECONDITION_FAILED)
                        .json({ success: false, error: message })
                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })
                case ex instanceof AccessBlockedError:
                    return response.status(HttpStatus.FORBIDDEN)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}