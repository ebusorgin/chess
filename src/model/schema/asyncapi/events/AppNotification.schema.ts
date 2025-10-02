import { ApiProperty } from "@nestjs/swagger";
import { AppNotificationDefaultType, IAppNotification } from "../../../../types/model/AppNotification.model";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { APIFriendRequestNotificationSchema } from "../../rest/notifications/types/FriendRequest.notification.schema";

class AppNotificationEventBodySchema implements IAppNotification {

    @ApiProperty({
        type: Number,
        description: 'Unique in-app notification identifier',
        example: 4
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
        example: new APIFriendRequestNotificationSchema(1337, 'ChessPlayer', false)
    })
    data!: AppNotificationDefaultType;

}

class AppNotificationEventSchema 
extends WsServerEvent<'notification', IAppNotification> {

    @ApiProperty({
        type: String,
        description: 'Event type: `notification`',
        example: 'notification'
    })
    declare type: 'notification'

    @ApiProperty({
        type: AppNotificationEventBodySchema,
        description: 'App notification event body',
    })
    declare data: AppNotificationEventBodySchema

}

export class WsAppNotificationEvent 
extends WsServerEventMessage {

    @ApiProperty({
        type: AppNotificationEventSchema,
        description: 'App notification event'
    })
    declare body: AppNotificationEventSchema

}

export const WsAppNotificationOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/notification',
    description: 'Event `notification`\n\n'+
    'Received from server when internal app notification is delivered to a subscriber (local push)',
    tags: [{ name: 'Server Events' }, { name: 'Social' }],
    message: {
        name: 'ServerAppNotificationEvent',
        payload: WsAppNotificationEvent
    }
}