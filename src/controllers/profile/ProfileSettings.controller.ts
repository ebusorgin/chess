import { Controller, Get, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { APIGetProfileSettingsRequest, APIGetProfileSettingsResponse, APIUpsertProfileSettingsRequest, APIUpsertProfileSettingsResponse } from "../../model/schema/rest/ProfileSettings.schema";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { ProfileDataProvider } from "../../providers/ProfileData.provider";
import { IProfileSetting, SupportedProfileSettingsMap } from "../../types/model/Profile.model";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";


@Controller('user/profile/settings')
@ApiTags('Settings & Personalization')
export class ProfileSettingsController {

    constructor(
        private profiles: ProfileDataProvider,
    ){}

    @Get()
    @ApiOperation({ summary: 'Get user profile settings' })
    @UseJWT()
    @ApiQuery({
        type: () => APIGetProfileSettingsRequest,
        description: 'Get full list of profile settings available in a profile<br/><br/>'+
            `Currently supported profile settings keys and values:<br/><br/>${
                Object.keys(SupportedProfileSettingsMap)
                .map(
                    key => '`'+key+'`: '+
                        (
                            typeof(SupportedProfileSettingsMap[key]) == 'object'
                            ? SupportedProfileSettingsMap[key].map(val => '"'+val+'"').join(' / ')
                            : SupportedProfileSettingsMap[key]
                        )
                ).join('<br/>')
            }`
    })
    @ApiResponse({
        type: () => APIGetProfileSettingsResponse,
        status: HttpStatus.OK,
        description: 'Successfully obtained all profile settings'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getProfileSettings(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetProfileSettingsRequest>,
        @Res() response: Response<APIGetProfileSettingsResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                settings = await this.profiles.getProfileSettings(+userId)

            return response.status(HttpStatus.OK)
                .json({ success: true, settings })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post()
    @ApiOperation({ summary: 'Add or update user profile settings (upsert)' })
    @UseJWT()
    @ApiBody({
        type: () => APIUpsertProfileSettingsRequest,
        description: 'Add or modify profile settings.<br/><br/>'+
            `Currently supported profile settings keys and values:<br/><br/>${
                Object.keys(SupportedProfileSettingsMap)
                .map(
                    key => '`'+key+'`: '+
                        (
                            typeof(SupportedProfileSettingsMap[key]) == 'object'
                            ? SupportedProfileSettingsMap[key].map(val => '"'+val+'"').join(' / ')
                            : SupportedProfileSettingsMap[key]
                        )
                ).join('<br/>')
            }`
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIUpsertProfileSettingsResponse,
        description: 'Successfully added/updated profile settings'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async upsertProfileSettings(
        @Req() request: Request<AuthRouteParams, unknown, APIUpsertProfileSettingsRequest, unknown>,
        @Res() response: Response<APIUpsertProfileSettingsResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                body = request.body

            this.filterProfileSettings(body.settings)
            
            const settings = await this.profiles.editProfileSettings(+userId, body.settings)

            return response.status(HttpStatus.OK)
                .json({ success: true, settings })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {
                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST)
                        .json({ success: false, error: message })
            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    private filterProfileSettings(settings: Omit<IProfileSetting, 'userId'>[]){
        const allowedKeys = Object.keys(SupportedProfileSettingsMap)
        settings.map(s => {
            if(allowedKeys.indexOf(s.name) == -1)
                throw new InvalidParameterError('Setting key "'+s.name+'" is not allowed')
            if(
                typeof(SupportedProfileSettingsMap[s.name]) == 'object' &&
                SupportedProfileSettingsMap[s.name].indexOf(s.value) == -1
            )
                throw new InvalidParameterError(
                    'Setting "'+s.name+'" does not allow value "'+s.value+'". Supported values are: '+
                    SupportedProfileSettingsMap[s.name].map(val => '"'+val+'"').join(',')
                )
        })
    }

}