import { ApiProperty } from "@nestjs/swagger";
import { IExtendedProfile, IProfile } from "../../../types/model/Profile.model";
import { GenericAPISuccessResponse } from "./Generic.schema";
import { API_FIND_PROFILE_MAX_LIST_LEN, API_FIND_PROFILE_MAX_NAME_LENGTH, API_FIND_PROFILE_MIN_NAME_LENGTH } from "../../../constants/Profiles.constants";
import { APIUserOnlineTrackingSchema } from "./Activity.schema";
import { IProfileFriendshipStatus } from "../../../types/model/Friendships.model";

export class APIGetMyProfileRequestQuery {}

export class APIGetProfileRequestQuery {

    @ApiProperty({
        type: String,
        description: 'User ID',
        example: '1337'
    })
    userId!: string

}

export class APIProfileSchema implements IProfile {

    @ApiProperty({
        type: Number,
        description: 'User ID of a profile owner',
        example: 1337
    })
    userId!: number;

    @ApiProperty({
        type: String,
        description: 'User name displayed in profile',
        example: 'AquaMonkey'
    })
    displayName!: string;

    @ApiProperty({
        type: String,
        description: 'Profile bio',
        example: 'I love chess!'
    })
    bio!: string;
    
    @ApiProperty({
        type: String,
        description: 'Player avatar as URL. An empty string if not specified'
    })
    avatar!: string;

    @ApiProperty({
        type: String,
        description: 'Player country (ISO-3166 A-2 country code)',
        example: 'US'
    })
    country!: string;

    @ApiProperty({
        type: Boolean,
        description: 'Whether a profile is hidden from public view',
        example: false, required: false
    })
    hidden!: boolean;

}

export class APIExtendedProfileSchema implements IExtendedProfile {

    @ApiProperty({
        type: () => APIProfileSchema,
        description: 'User profile data',
    })
    profile!: APIProfileSchema;

    @ApiProperty({
        type: APIUserOnlineTrackingSchema,
        description: 'User\'s online activity tracking data'
    })
    activity!: APIUserOnlineTrackingSchema

    @ApiProperty({
        type: Boolean,
        description: 'Whether a user has active paid content subscription'
    })
    hasSubscription!: boolean

    @ApiProperty({
        type: Number,
        description: 'Total player rating',
        example: 500
    })
    rating!: number

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when user profile has been created (registered date)'
    })
    createdAt!: number

}

export class APIGetProfileResponseBody extends GenericAPISuccessResponse {

    @ApiProperty({
        type: () => APIExtendedProfileSchema,
        description: 'Extended user profile',
    })
    extended_profile!: APIExtendedProfileSchema;

}

export class APIGetMyProfileResponseBody extends APIGetProfileResponseBody {


}

export class APIEditProfileRequestBody implements Omit<IProfile, 'userId' | 'avatar'> {

    @ApiProperty({
        type: String,
        description: 'User profile name',
        required: false,
        example: 'AquaMonkey'
    })
    displayName!: string;

    @ApiProperty({
        type: String,
        description: 'Player country (ISO-3166 A-2 country code)',
        required: false,
        example: 'US'
    })
    country!: string;

    @ApiProperty({
        type: String,
        description: 'Profile bio',
        required: false,
        example: 'I love chess!'
    })
    bio!: string;

    @ApiProperty({
        type: Boolean,
        description: 'Whether a profile is hidden from public view',
        example: false, required: false
    })
    hidden!: boolean;

}

export class APIEditProfileResponseBody extends GenericAPISuccessResponse {

    @ApiProperty({
        type: () => APIExtendedProfileSchema,
        description: 'Updated user profile',
    })
    extended_profile!: APIExtendedProfileSchema;

}

export class APIFindProfilesRequestBody {

    @ApiProperty({
        type: String,
        description: `Full or partial displayName of a user profile. Minimum length is ${
            API_FIND_PROFILE_MIN_NAME_LENGTH
        }, max is ${
            API_FIND_PROFILE_MAX_NAME_LENGTH
        }`
    })
    displayName!: string

    @ApiProperty({
        type: Number,
        description: 'Search results limit per page. Maximum supported amount is '+API_FIND_PROFILE_MAX_LIST_LEN,
        required: false,
        default: API_FIND_PROFILE_MAX_LIST_LEN
    })
    limit?: number

    @ApiProperty({
        type: Number,
        description: 'Search results page number',
        required: false,
        default: 0
    })
    page?: number

}

export class APIProfileFriendshipStatusSchema implements IProfileFriendshipStatus {

    @ApiProperty({
        type: Boolean,
        description: 'Is friend',
        example: false
    })
    isFriend!: boolean

    @ApiProperty({
        type: String,
        description: 'Determines current pending friendship request direction: `in`, `out` or `none`',
        example: 'none'
    })
    requested!: 'in' | 'out' | 'none'

}

class APIFoundProfileSchema {

    @ApiProperty({
        type: () => APIExtendedProfileSchema,
        description: 'Extended user profile',
    })
    extended_profile!: APIExtendedProfileSchema

    @ApiProperty({
        type: () => APIProfileFriendshipStatusSchema,
        description: 'Friendship status',
    })
    friendship!: IProfileFriendshipStatus

}

export class APIFindProfilesResponseBody {

    @ApiProperty({
        type: [APIFoundProfileSchema],
        description: 'List of found profiles',
    })
    profiles!: APIFoundProfileSchema[]

    @ApiProperty({
        type: Number,
        description: 'Total entries found in a database',
        example: 1
    })
    total!: number

    @ApiProperty({
        type: Number,
        description: 'Current page number',
        example: 0
    })
    page!: number

}

export class APIDeleteProfileRequestBody {}

export class APIDeleteProfileResponseBody extends GenericAPISuccessResponse {}