import { Controller, Get, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { APIApproveFriendRequest, APIApproveFriendRequestResponse, APIFriendRequestBody, APIFriendRequestResponseBody, APIGetFriendRequestsQuery, APIGetFriendRequestsResponse, APIGetFriendshipStatusRequest, APIGetFriendshipStatusResponse, APIGetFriendsListRequestQuery, APIGetFriendsListResponseBody, APIRejectFriendRequest, APIRejectFriendRequestResponse, APIRemoveFriendshipRequest, APIRemoveFriendshipResponse, MAX_FRIEND_REQUESTS_PER_PAGE } from "../../model/schema/rest/Friendships.schema";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { FriendListProvider } from "../../providers/FriendLists.provider";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { AlreadyExistsError, RecordInvalidatedError } from "../../types/errors/Idempotence.errors";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { AccessDeniedError } from "../../types/errors/Access.errors";
import { ProfileDataProvider } from "../../providers/ProfileData.provider";
import { IExtendedProfile } from "../../types/model/Profile.model";
import { IProfileFriendshipStatus } from "../../types/model/Friendships.model";

@Controller('friendship')
@ApiTags('Friendships')
export class FriendshipController {

    constructor(
        private provider: FriendListProvider,
        private profiles: ProfileDataProvider
    ){}

    @Get('status')
    @ApiOperation({ summary: 'Get friendship status with another player' })
    @UseJWT()
    @ApiQuery({
        type: () => APIGetFriendshipStatusRequest,
        description: 'Get current friendship status with user'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIGetFriendshipStatusResponse,
        description: 'Successfully obtained friendship status'
    })
    @RateLimit(10)
    @ServerErrorResponse()
    async getFriendshipStatus(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetFriendshipStatusRequest>,
        @Res() response: Response<APIGetFriendshipStatusResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                target = request.query.userId

            if(!+target) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: `"userId" parameter is not valid` })

            const { isFriend, pendingRequest } = await this.provider.getFriendshipStatus(+userId, +target)

            return response.status(HttpStatus.OK).json({
                success: true, isFriend, pendingRequest
            })

        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('pending_requests')
    @ApiOperation({ summary: 'List pending friend requests, inbound or outbound' })
    @UseJWT()
    @RateLimit(10)
    @ApiQuery({
        type: () => APIGetFriendRequestsQuery,
        description: 'Get list of pending friend requests, inbound or outbound'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIGetFriendRequestsResponse,
        description: 'Successfully obtained list of pending requests of a chosen direction'
    })
    @ServerErrorResponse()
    async getPendingRequests(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetFriendRequestsQuery>,
        @Res() response: Response<APIGetFriendRequestsResponse | GenericAPIError>
    ){

        try {

            let { userId } = request.params.authData,
                { type, page, items, limit } = request.query

            if(type != 'in' && type != 'out')
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: `"type" parameter is invalid: ${type}`})

            const requests = await this.provider.getPendingRequests(
                +userId, type, (+page || 0), (+(items || limit) || MAX_FRIEND_REQUESTS_PER_PAGE)
            )

            return response.status(HttpStatus.OK)
                .json({ success: true, requests, page: +page || 0 })
            
        } catch(ex) {

            const { message, stack } = ex as Error

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('send_request')
    @ApiOperation({ summary: 'Send friendship request to another player' })
    @UseJWT()
    @RateLimit(10)
    @ApiBody({
        type: () => APIFriendRequestBody,
        description: 'Send friend request'
    })
    @ApiResponse({
        type: () => APIFriendRequestResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully sent friend request'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.CONFLICT,
        description: 'Friendship request has already been sent by current player or a player they are trying to befriend, '+
        'or a friendship already exists between them'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_FOUND,
        description: 'User does not exist or has hidden their profile'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_ACCEPTABLE,
        description: 'Cannot send a friend request to self'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async sendRequest(
        @Req() request: Request<AuthRouteParams, unknown, APIFriendRequestBody, unknown>,
        @Res() response: Response<APIFriendRequestResponseBody| GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { to } = request.body

            if(!+to) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: `"to" parameter is invalid: ${to}`})

            if(+userId == +to) return response.status(HttpStatus.NOT_ACCEPTABLE)
                .json({ success: false, error: 'Cannot send friendship request to self' })

            await this.provider.sendFriendRequest(+userId, to)

            return response.status(HttpStatus.OK).json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof AlreadyExistsError:
                    return response.status(HttpStatus.CONFLICT)
                        .json({ success: false, error: message })
                case ex instanceof RecordInvalidatedError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: 'This player has been removed' })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('approve')
    @ApiOperation({ summary: 'Approve incoming friendship request' })
    @UseJWT()
    @RateLimit(10)
    @ApiBody({
        type: () => APIApproveFriendRequest,
        description: 'Approve incoming friend request'
    })
    @ApiResponse({
        type: () => APIApproveFriendRequestResponse,
        status: HttpStatus.OK,
        description: 'Successfully approved friend request'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.CONFLICT,
        description: 'Friendship request has already been approved or rejected'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.NOT_FOUND,
        description: 'There is no incoming friendship requests available for approval'
    })
    @ServerErrorResponse()
    async approveRequest(
        @Req() request: Request<AuthRouteParams, unknown, APIApproveFriendRequest, unknown>,
        @Res() response: Response<APIApproveFriendRequestResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { from } = request.body

            if(!+from) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: `"from" parameter is invalid: ${from}` })

            await this.provider.approveFriendRequest(+userId, from)

            return response.status(HttpStatus.OK)
                .json({ success: true })
            
        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof AlreadyExistsError:
                    return response.status(HttpStatus.CONFLICT)
                        .json({ success: false, error: message })
                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })

            }
            
            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('reject')
    @ApiOperation({ summary: 'Decline incoming friendship request' })
    @UseJWT()
    @RateLimit(20)
    @ApiBody({
        type: () => APIRejectFriendRequest,
        description: 'Reject incoming or outgoing friend request'
    })
    @ApiResponse({
        type: () => APIRejectFriendRequestResponse,
        status: HttpStatus.OK,
        description: 'Friend request rejection succeeded or nothing is done if request does not exist'
    })
    @ServerErrorResponse()
    async rejectRequest(
        @Req() request: Request<AuthRouteParams, unknown, APIRejectFriendRequest, unknown>,
        @Res() response: Response<APIRejectFriendRequestResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { target } = request.body

            if(!+target) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: `"target" parameter is invalid: ${target}`})

            await this.provider.rejectFriendRequest(+userId, target)

            return response.status(HttpStatus.OK)
                .json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof AlreadyExistsError:
                    return response.status(HttpStatus.CONFLICT)
                        .json({ success: false, error: message })
                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.NOT_FOUND)
                        .json({ success: false, error: message })

            }
            
            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Get('list')
    @ApiOperation({ summary: 'Get list of players currently befriended with' })
    @UseJWT()
    @RateLimit(20)
    @ApiQuery({
        type: () => APIGetFriendsListRequestQuery,
        description: 'Get friends list'
    })
    @ApiResponse({
        type: () => APIGetFriendsListResponseBody,
        status: HttpStatus.OK,
        description: 'Successfully obtained friends list'
    })
    @ApiResponse({
        type: () => GenericAPIError,
        status: HttpStatus.FORBIDDEN,
        description: 'Cannot obtain a friends list of specified profile due to privacy settings'
    })
    @ServerErrorResponse()
    async getFriendsList(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetFriendsListRequestQuery>,
        @Res() response: Response<APIGetFriendsListResponseBody | GenericAPIError>
    ){

        try {

            const asUser = request.params.authData.userId

            let { page, items, userId, limit } = request.query

            if(!+userId) userId = asUser

            const friends = await this.provider.getFriendsList(
                    +userId, (+page || 0), (+(items || limit) || MAX_FRIEND_REQUESTS_PER_PAGE), +asUser
                ),
                total = await this.provider.getTotalFriends(+userId, +asUser)

            let friendsWithStatus : { extended_profile: IExtendedProfile, friendship: IProfileFriendshipStatus }[] = []
                    
            if(userId == asUser) {
                friendsWithStatus = friends.map(f => ({
                    extended_profile: f.extended_profile,
                    friendship: { isFriend: true, requested: 'none' }
                }))
            } else {
                const friendshipStatuses = await this.profiles.getFriendshipsWithProfiles(
                    friends
                    .map(f => f.extended_profile.profile.userId)
                    .filter(uid => uid != +asUser),
                    +asUser
                )
                friendsWithStatus = friends.map(f => ({
                    extended_profile: f.extended_profile,
                    friendship: friendshipStatuses[f.extended_profile.profile.userId] || { isFriend: false, requested: 'none' }
                }))
            }

            return response.status(HttpStatus.OK)
                .json({ success: true, friends: friendsWithStatus, total, page: +page || 0 })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.FORBIDDEN).json({
                        success: false, error: 'This player does not show his friends'
                    })

            }
            
            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

    @Post('remove')
    @UseJWT()
    @ApiOperation({ summary: 'Remove user from friends list' })
    @ApiBody({
        type: () => APIRemoveFriendshipRequest,
        description: 'Remove user from friends list'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Successfully removed a user from friends list'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async deleteFriend(
        @Req() request: Request<AuthRouteParams, unknown, APIRemoveFriendshipRequest, unknown>,
        @Res() response: Response<APIRemoveFriendshipResponse | GenericAPIError>
    ){

        try {

            const fromUserId = request.params.authData.userId,
                { userId } = request.body

            if(!+userId) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: 'Invalid "userId" parameter: '+userId})

            await this.provider.removeFriendship(+fromUserId, +userId)

            return response.status(HttpStatus.OK)
                .json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error
            
            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}