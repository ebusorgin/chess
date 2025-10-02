import { ApiProperty } from "@nestjs/swagger";
import { IProfile } from "../../../../../types/model/Profile.model";


export class WsProfileSchema implements IProfile {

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
        description: 'Player avatar as URL. An empty string if not specified'
    })
    avatar!: string;

    @ApiProperty({
        type: String,
        description: 'Profile bio',
        example: 'I love chess!'
    })
    bio!: string;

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