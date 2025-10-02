import { Controller, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { PushNotificationsProvider } from "../../providers/PushNotifications.provider";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { APIAddPushNotificationTokenRequest, APIAddPushNotificationTokenResponse, APIRemovePushNotificationTokensRequest, APIRemovePushNotificationTokensResponse } from "../../model/schema/rest/Notifications.schema";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { validateDeviceFingerprint } from "../../modules/helpers/DeviceFingerprint.helpers";


@Controller('push')
@ApiTags('Notifications')
export class NotificationController {

    constructor(private notifications: PushNotificationsProvider){}

    @Post('add_token')
    @ApiOperation({ summary: 'Register new Push notifications token & link it to user account' })
    @UseJWT()
    @ApiBody({
        type: () => APIAddPushNotificationTokenRequest,
        description: 'Register new Push notifications token & link it to user account'
    })
    @ApiResponse({
        type: () => APIAddPushNotificationTokenResponse,
        status: HttpStatus.OK,
        description: 'Successfully registered push notification token in a user account'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async addPushToken(
        @Req() request: Request<AuthRouteParams, unknown, APIAddPushNotificationTokenRequest, unknown>,
        @Res() response: Response<APIAddPushNotificationTokenResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { type, value } = request.body,
                dev = request.headers['user-agent'] as string

            if(!validateDeviceFingerprint(dev)) {
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid device fingerprint: '+dev.toString() })
            }

            await this.notifications.upsertToken(+userId, type, value, dev)

            return response.status(HttpStatus.OK)
                .json({ success: true, dev })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST)
                        .json({ success: false, error: message })
                default: return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .json({ success: false, error: message, stack })

            }

        }

    }

    @Post('remove_tokens')
    @ApiOperation({ summary: 'Remove user-associated Push tokens of specific type' })
    @UseJWT()
    @ApiBody({
        type: () => APIRemovePushNotificationTokensRequest,
        description: 'Remove user-associated Push tokens of specific type'
    })
    @ApiResponse({
        type: () => APIRemovePushNotificationTokensResponse,
        status: HttpStatus.OK,
        description: 'Successfully removed push notification tokens from a user account'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async removePushTokens(
        @Req() request: Request<AuthRouteParams, unknown, APIRemovePushNotificationTokensRequest, unknown>,
        @Res() response: Response<APIRemovePushNotificationTokensResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { type } = request.body,
                dev = request.headers['user-agent'] as string

            if(!validateDeviceFingerprint(dev)) {
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid device fingerprint: '+dev.toString() })
            }

            await this.notifications.removeTokens(+userId, dev, type)

            return response.status(HttpStatus.OK)
                .json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST)
                        .json({ success: false, error: message })
                default: return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .json({ success: false, error: message, stack })

            }

        }

    }

}