import { Controller, Get, HttpStatus, Req, Res } from "@nestjs/common";
import { Request, Response } from "express";
import { GenericAPIError } from "../../model/schema/rest/Generic.schema";
import { APIAchievementsConfigResponse, APIListAchievementsRequest, APIListAchievementsResponse } from "../../model/schema/rest/Achievements.schema";
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { AchievementsInfoProvider } from "../../providers/Achievements.provider";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { AccessDeniedError } from "../../types/errors/Access.errors";

@Controller('achievements')
@ApiTags('Achievements')
export class AchievementsController {

    constructor(
        private achievements: AchievementsInfoProvider
    ){}

    @Get('config')
    @ApiOperation({ summary: 'Get achievements client config' })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIAchievementsConfigResponse,
        description: 'Successfully obtained achievements client config'
    })
    async getConfig(
        @Req() request: Request<unknown, unknown, unknown, unknown>,
        @Res() response: Response<APIAchievementsConfigResponse | GenericAPIError>
    ){

        const config = this.achievements.getConfig()
            .map(entry => ({ id: entry.id, default_name: entry.default_name, default_caption: entry.default_caption}))

        return response.status(HttpStatus.OK).json({
            success: true,
            config
        })

    }

    @Get('list')
    @ApiOperation({ summary: 'List user achievements and their progress' })
    @UseJWT()
    @ApiQuery({
        type: () => APIListAchievementsRequest,
        description: 'List user achievements and their progress'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIListAchievementsResponse,
        description: 'Successfully obtained player\'s achievements list'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'Could not list player\'s achievements list due to privacy settings'
    })
    async getAchievements(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIListAchievementsRequest>,
        @Res() response: Response<APIListAchievementsResponse | GenericAPIError>
    ){

        try {

            const fromUserId = request.params.authData.userId,
                { userId } = request.query

            const list = await this.achievements.listAchievements(+(userId || fromUserId), +fromUserId)

            return response.status(HttpStatus.OK)
                .json({ success: true, list })

        } catch(ex) {

            const { message, stack } = (ex as Error)

            switch(true) {

                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.FORBIDDEN)
                        .json({ success: false, error: 'This player is not showing his achievements' })
                
            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}