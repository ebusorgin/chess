import { Controller, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Request, Response } from "express";
import { verify } from "jsonwebtoken";
import { createJWTAuthToken } from "../../providers/guards/JWTAuth.provider";
import { APIRefreshTokenRequestBody, APIRefreshTokenResponseBody } from "../../model/schema/rest/APIAuth.schema";
import { GenericAPIError, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { NotifyWhenResponseStatus } from "../../providers/interceptors/ErrorNotifier.interceptor";

const secret = process.env.JWT_AUTH_SECRET!;

if(!secret) throw new Error('JWT_AUTH_SECRET env var not defined');

@Controller('auth')
@ApiTags('Authentication')
export class RefreshTokensController {

    @Post('refreshToken')
    @ApiOperation({ summary: 'Refresh expiring internal JWT auth token' })
    @ApiBody({
        type: () => APIRefreshTokenRequestBody,
        description: 'Refresh outdated (expired) JWT access token'
    })
    @ApiResponse({
        type: () => APIRefreshTokenResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully obtained new access token'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.FORBIDDEN,
        description: 'Missing or corrupt token in request body'
    })
    @ServerErrorResponse()
    @NotifyWhenResponseStatus([
        HttpStatus.FORBIDDEN
    ])
    async refreshToken(
        @Req() request: Request<unknown, unknown, APIRefreshTokenRequestBody, unknown>,
        @Res() response: Response<APIRefreshTokenResponseBody | GenericAPIError>
    ){

        try {

            const { token } = request.body

            if(!token) return response.status(HttpStatus.FORBIDDEN)
                .json({ success: false, error: '`token` parameter missing in request payload'})

            let decoded : { userId: string }

            try {

                decoded = verify(token, secret) as { userId: string }

            } catch(ex) {

                return response.status(HttpStatus.FORBIDDEN)
                    .json({ success: false, error: 'JWT verification error: '+(ex as Error).message})

            }

            const accessToken = createJWTAuthToken(decoded.userId)

            return response.status(HttpStatus.OK).json({ success: true, accessToken })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }
    
}
