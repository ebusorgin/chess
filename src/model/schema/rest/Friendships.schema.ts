import { ApiProperty } from "@nestjs/swagger";
import { GenericAPISuccessResponse } from "./Generic.schema";
import { IFriendRequest, IProfileFriendshipStatus } from "../../../types/model/Friendships.model";
import { APIExtendedProfileSchema, APIProfileFriendshipStatusSchema, APIProfileSchema } from "./Profiles.schema";

export class APIGetFriendshipStatusRequest {

    @ApiProperty({
        type: String,
        description: 'User ID to obtain friendship status for'
    })
    userId!: string
    
}

export class APIGetFriendshipStatusResponse 
extends GenericAPISuccessResponse {

    @ApiProperty({
        type: Boolean,
        description: 'Whether a user with specified ID is a friend of current user'
    })
    isFriend!: boolean

    @ApiProperty({
        type: String,
        description: 'Whether a user has a pending friendship request from/to target user. Can be `in`, `out` or `none`',
        example: 'none'
    })
    pendingRequest!: 'in' | 'out' | 'none'

}

export const MAX_FRIEND_REQUESTS_PER_PAGE = 50

export class APIGetFriendRequestsQuery {

    @ApiProperty({
        type: String,
        description: 'Requests direction: `in` for inbound requests, `out` for outbound',
        example: 'in'
    })
    type!: 'in' | 'out'

    @ApiProperty({
        type: String,
        description: 'Page number, (starts with and defaults to 0)',
        default: 0, required: false
    })
    page!: string

    items?: string

    @ApiProperty({
        type: String,
        description: `Amount of items to display per page (max: ${MAX_FRIEND_REQUESTS_PER_PAGE})`
    })
    limit!: string

}

class FriendRequestsListItemAPISchema implements IFriendRequest {

    @ApiProperty({
        type: Number,
        description: 'Request sender user ID',
        example: 1337
    })
    from!: number

    @ApiProperty({
        type: Number,
        description: 'Request receiver user ID',
        example: 1338
    })
    to!: number

    @ApiProperty({
        type: Number,
        description: 'Issued at (UTC timestamp)',
        example: new Date().getTime()
    })
    iat!: number

    @ApiProperty({
        type: APIProfileSchema,
        description: 'User profile data of sender (inbound) or receiver (outbound)'
    })
    profile!: APIProfileSchema

}

export class APIGetFriendRequestsResponse 
extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [FriendRequestsListItemAPISchema],
        description: 'Friend requests list'
    })
    requests!: FriendRequestsListItemAPISchema[]

    @ApiProperty({
        type: Number,
        description: 'Currently requested listing page number'
    })
    page!: number

}

export class APIGetFriendsListRequestQuery {

    @ApiProperty({
        type: String,
        description: 'Page number (starts with 0)',
        example: 0
    })
    page!: string

    items?: string

    @ApiProperty({
        type: String,
        description: `Amount of items to display per page (max: ${MAX_FRIEND_REQUESTS_PER_PAGE})`
    })
    limit!: string

    @ApiProperty({
        type: String,
        description: 'User ID for which to obtain friends list. Defaults to authenticated user ID if not explicitly provided',
        required: false
    })
    userId!: string

}

class FriendshipItemAPISchema  {

    @ApiProperty({
        type: APIExtendedProfileSchema,
        description: 'Friend profile data'
    })
    extended_profile!: APIExtendedProfileSchema;

    @ApiProperty({
        type: () => APIProfileFriendshipStatusSchema,
        description: 'Friendship status',
    })
    friendship!: IProfileFriendshipStatus

}

export class APIGetFriendsListResponseBody 
extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [FriendshipItemAPISchema],
        description: 'Friends list'
    })
    friends!: FriendshipItemAPISchema[]

    @ApiProperty({
        type: Number,
        description: 'Total number of player\'s friends'
    })
    total!: number

    @ApiProperty({
        type: Number,
        description: 'Currently requested listing page number'
    })
    page!: number

}

export class APIFriendRequestBody {

    @ApiProperty({
        type: Number,
        description: 'User ID to send a friend request to'
    })
    to!: number

}

export class APIFriendRequestResponseBody extends GenericAPISuccessResponse {}

export class APIApproveFriendRequest {

    @ApiProperty({
        type: Number,
        description: 'User ID to approve a friend request coming from'
    })
    from!: number

}

export class APIApproveFriendRequestResponse extends GenericAPISuccessResponse {}

export class APIRejectFriendRequest {

    @ApiProperty({
        type: Number,
        description: 'User ID for which to reject an incoming or outgoing friend request'
    })
    target!: number
    
}

export class APIRejectFriendRequestResponse extends GenericAPISuccessResponse {}

export class APIRemoveFriendshipRequest {

    @ApiProperty({
        type: Number,
        description: 'User ID to delete from friends list',
        example: 1337
    })
    userId!: number

}

export class APIRemoveFriendshipResponse extends GenericAPISuccessResponse {}