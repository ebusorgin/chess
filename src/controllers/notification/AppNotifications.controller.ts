import { Controller, Get, HttpStatus, Req, Res } from "@nestjs/common";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { APIAppNotificationsListSample, APICountNewNotificationsRequest, APICountNewNotificationsResponse, APIGetAppNotificationsRequest, APIGetAppNotificationsResponse } from "../../model/schema/rest/notifications/AppNotification.schema";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { GenericAPIError } from "../../model/schema/rest/Generic.schema";
import { AppNotificationsProvider } from "../../providers/AppNotifications.provider";


@Controller('notifications')
@ApiTags('Notifications')
export class AppNotificationsController {

    constructor(
        private notifications: AppNotificationsProvider
    ){}

    @Get('history')
    @UseJWT()
    @ApiOperation({ summary: 'Get notifications history' })
    @RateLimit(20)
    @ApiQuery({
        type: () => APIGetAppNotificationsRequest,
        description: 'Get notifications history'
    })
    @ApiResponse({
        type: () => APIGetAppNotificationsResponse,
        status: HttpStatus.OK,
        description: 'Successfully obtained user notification history'
    })
    async getNotifications(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetAppNotificationsRequest>,
        @Res() response: Response<APIGetAppNotificationsResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                list = await this.notifications.getNotifications(+userId)

            return response.status(HttpStatus.OK)
                .json({ success: true, list })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('new')
    @ApiOperation({ summary: 'Count new notifications arrived after last received notification' })
    @UseJWT()
    @ApiQuery({
        type: () => APICountNewNotificationsRequest,
        description: 'Count new notifications arrived after last received notification'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APICountNewNotificationsResponse,
        description: 'Successfully obtained amount of new notifications'
    })
    async countNewNotifications(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APICountNewNotificationsRequest>,
        @Res() response: Response<APICountNewNotificationsResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { after } = request.query,
                count = await this.notifications.countNewNotifications(+userId, +after)

            return response.status(HttpStatus.OK)
                .json({ success: true, count })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}