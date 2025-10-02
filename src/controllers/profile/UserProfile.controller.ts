import { Controller, Get, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { ProfileDataProvider } from "../../providers/ProfileData.provider";
import validator from 'validator'
import { APIDeleteProfileRequestBody, APIDeleteProfileResponseBody, APIEditProfileRequestBody, APIEditProfileResponseBody, APIFindProfilesRequestBody, APIFindProfilesResponseBody, APIGetMyProfileRequestQuery, APIGetMyProfileResponseBody, APIGetProfileRequestQuery, APIGetProfileResponseBody } from "../../model/schema/rest/Profiles.schema";
import { GenericAPIError, GenericBadRequestResponse, GenericNotFoundResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { API_FIND_PROFILE_MAX_LIST_LEN, API_FIND_PROFILE_MAX_NAME_LENGTH, API_FIND_PROFILE_MIN_NAME_LENGTH } from "../../constants/Profiles.constants";
import { UserNotFoundError } from "../../types/errors/Users.errors";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { AlreadyExistsError } from "../../types/errors/Idempotence.errors";
import { UserReportsProvider } from "../../providers/UserReports.provider";

@Controller('user/profile')
@ApiTags('Users')
export class UserProfileController {

    constructor(
        private profiles: ProfileDataProvider,
        private reports: UserReportsProvider,
    ){}

    @Get('my')
    @ApiOperation({ summary: 'Get user\'s own profile data' })
    @UseJWT()
    @ApiQuery({
        type: () => APIGetMyProfileRequestQuery,
        description: 'Get user\'s own profile data'
    })
    @ApiResponse({
        type: () => APIGetMyProfileResponseBody,
        description: 'Successfully obtained user\'s profile data',
        status: HttpStatus.OK
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_FOUND,
        description: 'User profile not found or is hidden'
    })
    @RateLimit(10)
    @GenericNotFoundResponse()
    @ServerErrorResponse()
    async getProfile(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetMyProfileRequestQuery>,
        @Res() response: Response<APIGetMyProfileResponseBody | GenericAPIError>
    ) {

        try {

            const { userId } = request.params.authData

            const profile = await this.profiles.getProfile(+userId)

            if(profile.hidden) return response.status(HttpStatus.NOT_FOUND)
                .json({ success: false, error: 'Your player profile has been removed' })

            const [extended_profile] = await this.profiles.getExtendedProfiles([profile], true)

            return response.status(HttpStatus.OK).json({
                success: true,
                extended_profile
            })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof UserNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: 'This player has been removed' })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('edit')
    @ApiOperation({ summary: 'Edit user\'s own profile data' })
    @UseJWT()
    @ApiBody({
        type: () => APIEditProfileRequestBody,
        description: 'Edit profile data. Accepts a partial Profile object as a set of properties to update'
    })
    @ApiResponse({
        type: () => APIEditProfileResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully updated user profile data'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.CONFLICT,
        description: 'Fields uniqueness check failed (e.g. displayName already exists)'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_ACCEPTABLE,
        description: 'Input content violates content filtering rules (e.g. displayName or bio contains forbidden words)'
    })
    @RateLimit(5)
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async editProfile(
        @Req() request: Request<AuthRouteParams, unknown, APIEditProfileRequestBody, unknown>,
        @Res() response: Response<APIEditProfileResponseBody | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                update = request.body

            delete (update as { avatar?: any }).avatar

            const profile = await this.profiles.editProfile(+userId, update),
                [extended_profile] = await this.profiles.getExtendedProfiles([profile], true)

            return response.status(HttpStatus.OK)
                .json({ success: true, extended_profile })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {
                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST)
                        .json({ success: false, error: message })
                case ex instanceof AlreadyExistsError:
                    return response.status(HttpStatus.CONFLICT)
                        .json({ success: false, error: message })
            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('')
    @ApiOperation({ summary: 'Get other user\'s visible profile data' })
    @ApiQuery({
        type: () => APIGetProfileRequestQuery,
        description: 'Get user profile by user ID'
    })
    @ApiResponse({
        type: () => APIGetProfileResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully obtained user profile data'
    })
    @RateLimit(10)
    @GenericNotFoundResponse()
    @ServerErrorResponse()
    async getProfileByUserId(
        @Req() request: Request<{ user_id: string }, unknown, unknown, APIGetProfileRequestQuery>,
        @Res() response: Response<APIGetProfileResponseBody | GenericAPIError>
    ){

        try {

            const { userId } = request.query,
                profile = await this.profiles.getProfile(+userId)

            if(!profile || profile.hidden) return response.status(HttpStatus.NOT_FOUND)
                .json({ success: false, error: `Profile #${userId} not found`})

            const [extended_profile] = await this.profiles.getExtendedProfiles([profile], false)

            return response.status(HttpStatus.OK)
                .json({
                    success: true,
                    extended_profile
                })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof UserNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: 'This player has been removed' })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('find')
    @ApiOperation({ summary: 'Find user profile by full or partial user name'})
    @UseJWT()
    @ApiBody({
        type: () => APIFindProfilesRequestBody,
        description: 'Find profiles by full or partial user name'
    })
    @ApiResponse({
        type: () => APIFindProfilesResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully obtained list of found profiles'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_ACCEPTABLE,
        description: 'Invalid displayName parameter provided'
    })
    @RateLimit(5)
    @ServerErrorResponse()
    async findUserProfileByName(
        @Req() request: Request<AuthRouteParams, unknown, APIFindProfilesRequestBody, unknown>,
        @Res() response: Response<APIFindProfilesResponseBody | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData

            const { displayName, limit, page } = request.body

            const valid = validator.isLength(displayName, { min: API_FIND_PROFILE_MIN_NAME_LENGTH, max: API_FIND_PROFILE_MAX_NAME_LENGTH })

            if(!valid) return response.status(HttpStatus.NOT_ACCEPTABLE)
                .json({
                    success: false,
                    error: `Invalid displayName parameter: Acceptable value is a string of length between ${
                        API_FIND_PROFILE_MIN_NAME_LENGTH
                    } and ${
                        API_FIND_PROFILE_MAX_NAME_LENGTH
                    }`
                })

            const profiles = await this.profiles.findProfiles(
                    displayName, +(''+page) || 0, +(''+limit) || API_FIND_PROFILE_MAX_LIST_LEN, +userId
                ),
                total = await this.profiles.countProfilesByName(displayName, +userId),
                extended = await this.profiles.getExtendedProfiles(profiles, false),
                friendships = await this.profiles.getFriendshipsWithProfiles(profiles.map(p => p.userId), +userId),
                extWithFriendships = extended.map((ext) => ({
                    extended_profile: ext,
                    friendship: friendships[ext.profile.userId] || { isFriend: false, requested: 'none' }
                }))

            return response.status(HttpStatus.OK)
                .json({
                    success: true,
                    profiles: extWithFriendships,
                    total, page: +(''+page) || 0
                })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('delete')
    @ApiOperation({ summary: 'Mark profile as deleted' })
    @UseJWT()
    @ApiBody({
        type: () => APIDeleteProfileRequestBody,
        description: 'Mark profile as deleted. Does not explicitly remoe a profile; '+
        'switches all privacy settings to never show profile contents and removes a profile from all public listings instead'
    })
    @ApiResponse({
        type: () => APIDeleteProfileResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully marked a profile as deleted'
    })
    @ServerErrorResponse()
    async deleteProfile(
        @Req() request: Request<AuthRouteParams, unknown, APIDeleteProfileRequestBody, unknown>,
        @Res() response: Response<APIDeleteProfileResponseBody | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData

            //await this.profiles.hideProfile(+userId)

            await this.reports.generateUserDeleteRequest(+userId)

            return response.status(HttpStatus.OK).json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}

