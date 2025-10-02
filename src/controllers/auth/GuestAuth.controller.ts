import { Controller, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { Request, Response } from "express";
import { ApiBody, ApiOperation, ApiProperty, ApiResponse, ApiTags } from "@nestjs/swagger";
import { GuestAuthenticationProvider } from "../../providers/auth/GuestAuthentication.provider";
import { GenericAPIError, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { APIGuestAuthRequestBody, APIGuestAuthResponseBody } from "../../model/schema/rest/APIAuth.schema";
import { AccessDeniedError } from "../../types/errors/Access.errors";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";

@Controller('auth')
@ApiTags('Authentication')
export class GuestAuthController {

    constructor(
        private auth: GuestAuthenticationProvider
    ){}

    @Post('guest')
    @ApiOperation({ summary: 'Create new guest user & obtain internal JWT token' })
    @ApiBody({
        type: () => APIGuestAuthRequestBody,
        description: 'Authenticate using guest login credentials'
    })
    @ApiResponse({
        type: () => APIGuestAuthResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully authenticated as guest'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_FOUND,
        description: 'User profile has been removed'
    })
    @ServerErrorResponse()
    async guestAuth(
        @Req() request: Request<unknown, unknown, APIGuestAuthRequestBody, unknown>,
        @Res() response: Response<APIGuestAuthResponseBody | GenericAPIError>
    ) {

        if(!!+process.env.API_DISABLE_GUEST_AUTH!)
            return response.status(HttpStatus.NOT_FOUND)
                .json({ success: false, error: 'Guest authentication is disabled' })

        try {

            const { token } = await this.auth.guestAuth()

            return response.status(HttpStatus.OK)
                .json({ success: true, accessToken: token })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {
                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })
            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}
