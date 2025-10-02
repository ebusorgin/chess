import { ApiProperty } from "@nestjs/swagger";
import { APIProfileSchema } from "../../Profiles.schema";
import { IFriendRequestNotification } from "../../../../../types/model/notifications/FriendRequestNotification.model";


export class APIFriendRequestNotificationSchema
implements IFriendRequestNotification {

    constructor(userId: number, displayName: string, accepted: boolean = false){
        this.from = new APIProfileSchema()
        this.from.avatar = ''
        this.from.bio = 'I love Chess!'
        this.from.country = 'US',
        this.from.displayName = displayName
        this.from.userId = userId
        this.from.hidden = false
        this.accepted = accepted
        this.rejected = false
    }

    @ApiProperty({
        type: APIProfileSchema,
        description: 'Friend request sender profile'
    })
    from!: APIProfileSchema

    @ApiProperty({
        type: Boolean,
        description: 'Whether a request has already been accepted',
        example: false
    })
    accepted!: boolean
    
    @ApiProperty({
        type: Boolean,
        description: 'Whether a request has been declined',
        example: false
    })
    rejected!: boolean;
}