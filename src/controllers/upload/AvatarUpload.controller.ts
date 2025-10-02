import { Controller, HttpStatus, Post, Req, Res, UploadedFile, UseFilters, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { Request, Response } from 'express'
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { ProfileDataProvider } from "../../providers/ProfileData.provider";
import { AvatarUploadsProvider } from "../../providers/AvatarUpload.provider";
import { FileUploadExceptionFilter } from "../filters/FileUploadException.filter";
import { APIAssetUploadContentFilterError, APIAssetUploadResponseBody } from "../../model/schema/rest/AssetUpload.schema";
import { InvalidContentProvidedError } from "../../types/errors/ContentFiltering.errors";
import { UserRestrictionsProvider } from "../../providers/UserRestrictions.provider";
import { AccessBlockedError } from "../../types/errors/Access.errors";

const AVATAR_UPLOAD_LIMIT_BYTES = 2 * 1024 * 1024 // 2 MB file size limit

const UploadRules = FileInterceptor('file', {
    limits: { fileSize: AVATAR_UPLOAD_LIMIT_BYTES } 
})

@Controller('avatar')
@ApiTags('Assets upload')
export class AvatarUploadController {

    constructor(
        private profiles: ProfileDataProvider,
        private avatars: AvatarUploadsProvider,
        private restrictions: UserRestrictionsProvider
    ){}

    @Post('upload')
    @UseJWT()
    @UseInterceptors(UploadRules)
    @UseFilters(FileUploadExceptionFilter)
    @ApiOperation({ summary: 'Upload avatar' })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        description: 'Player avatar upload',
        schema: {
            type: 'object',
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @ApiResponse({
        type: () => APIAssetUploadResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully uploaded and updated player avatar'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.PAYLOAD_TOO_LARGE,
        description: 'Uploaded file is too large. Current file size limit is '+
            Math.round(AVATAR_UPLOAD_LIMIT_BYTES / 1024 / 1024)+'MB'
    })
    @ApiResponse({
        type: () => APIAssetUploadContentFilterError,
        status: HttpStatus.NOT_ACCEPTABLE,
        description: 'Content filtering error: detected inappropriate content in uploaded avatar'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        description: 'User is not allowed to change avatar',
        status: HttpStatus.FORBIDDEN
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async uploadAvatar(
        @Req() request: Request<AuthRouteParams, unknown, unknown, unknown>,
        @Res() response: Response<APIAssetUploadResponseBody | APIAssetUploadContentFilterError | GenericAPIError>,
        @UploadedFile() file: Express.Multer.File
    ){

        try {

            const { userId } = request.params.authData

            await this.restrictions.verifyUserNotBanned(+userId)

            const restricted_avatar = await this.restrictions.hasUserScopeRestriction(+userId, 'avatar_change')

            if(restricted_avatar) return response.status(HttpStatus.FORBIDDEN)
                .json({ success: false, error: 'Feature access is restricted for this account' })

            const url = await this.avatars.uploadAvatar(+userId, file)

            const profile = await this.profiles.getProfile(+userId)

            profile.avatar = url

            await this.profiles.editProfile(+userId, profile)

            return response.status(HttpStatus.OK).json({ success: true, url })

            
        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true){
                case ex instanceof InvalidContentProvidedError:
                    return response.status(HttpStatus.NOT_ACCEPTABLE)
                        .json({ success: false, error: message, tags: ex.tags })
                case ex instanceof AccessBlockedError:
                    return response.status(HttpStatus.UNAUTHORIZED)
                        .json({ success: false, error: message })
            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}