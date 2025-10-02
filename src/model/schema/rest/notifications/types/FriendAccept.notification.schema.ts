import { ApiProperty } from "@nestjs/swagger";
import { APIProfileSchema } from "../../Profiles.schema";
import {
    IFriendAcceptedNotification,
    IFriendRequestNotification
} from "../../../../../types/model/notifications/FriendRequestNotification.model";


export class APIFriendAcceptNotificationSchema
implements IFriendAcceptedNotification {

    constructor(userId: number, displayName: string){
        this.from = new APIProfileSchema()
        this.from.avatar = ''
        this.from.bio = 'I love Checkers!'
        this.from.country = 'US'
        this.from.displayName = displayName
        this.from.userId = userId
        this.from.hidden = false

    }

    @ApiProperty({
        type: APIProfileSchema,
        description: 'Friend request acceptor profile'
    })
    from!: APIProfileSchema

}