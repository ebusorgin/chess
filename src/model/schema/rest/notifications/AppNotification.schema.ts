import { ApiProperty } from "@nestjs/swagger";
import { AppNotificationDefaultType, IAppNotification } from "../../../../types/model/AppNotification.model";
import { APIFriendRequestNotificationSchema } from "./types/FriendRequest.notification.schema";
import { GenericAPISuccessResponse } from "../Generic.schema";
import { APIAchievementNotificationSchema } from "./types/Achievement.notification.schema";
import { APIGameInviteNotificationSchema } from "./types/GameInvite.notification.schema";
import { APIFriendAcceptNotificationSchema } from "./types/FriendAccept.notification.schema";

export class APIAppNotificationSchema
implements IAppNotification {

    constructor(
        id: number,
        type: string,
        data: AppNotificationDefaultType,
        iat: number
    ){
        this.id = id
        this.type = type
        this.data = data
        this.iat = iat
    }

    @ApiProperty({
        type: Number,
        description: 'Unique in-app notification identifier',
        example: 123
    })
    id?: number;

    @ApiProperty({
        type: Number,
        description: 'Notificaton subject ID. Usually represents entity ID related to notification type, '+
        'e.g. user ID of friend request issuer in `friend_request` notification'
    })
    subject_id!: number;

    @ApiProperty({
        type: String,
        description: 'Notification data type',
        example: 'friend_request'
    })
    type!: string;

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when a notification has been issued',
        example: Date.now()
    })
    iat!: number;

    @ApiProperty({
        type: Object,
        description: 'Notification data. See example values for notification structures of various types',
        examples: [
            APIFriendRequestNotificationSchema
        ]
    })
    data!: AppNotificationDefaultType;

}

export class APIGetAppNotificationsRequest {}

export const APIAppNotificationsListSample = [
    new APIAppNotificationSchema(
        4, 'friend_request',
        new APIFriendRequestNotificationSchema(1337, 'ChessPlayer', false),
        Date.now()
    ),
    new APIAppNotificationSchema(
        5, 'friend_accepted',
        new APIFriendAcceptNotificationSchema(1338, 'AnotherCheckersPlayer'),
        Date.now() - 3_600_000
    ),
    new APIAppNotificationSchema(
        3, 'achievement',
        new APIAchievementNotificationSchema(1, 'First Chess Game', 'Play your first game of chess'),
        Date.now()
    ),
    new APIAppNotificationSchema(
        2, 'game_invite',
        new APIGameInviteNotificationSchema(1338, 'AnotherChessPlayer', false),
        Date.now() - 3_600_000
    ),
]

export class APIGetAppNotificationsResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [APIAppNotificationSchema],
        description: 'List of in-app notifications',
        example: APIAppNotificationsListSample
    })
    list!: APIAppNotificationSchema[]

}

export class APICountNewNotificationsRequest {

    @ApiProperty({
        type: String,
        description: 'Newest notification ID received by client',
        example: 3
    })
    after!: string

}

export class APICountNewNotificationsResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: Number,
        description: 'Amount of new notifications arrived after specified ID'
    })
    count!: number

}