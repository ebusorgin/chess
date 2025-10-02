import { ApiProperty } from "@nestjs/swagger"
import { NOTIFICATION_TOKEN_LENGTH_LIMIT, NOTIFICATION_TOKEN_TYPE_CHARLIMIT } from "../../../constants/NotificationTokens.constrants"
import { GenericAPISuccessResponse } from "./Generic.schema"


export class APIAddPushNotificationTokenRequest {

    @ApiProperty({
        type: String,
        description: 'Push notification token type (e.g. `fcm`, `vapid` or other supported push messaging token type). '+
        'Limited to '+NOTIFICATION_TOKEN_TYPE_CHARLIMIT+' characters',
        example: 'fcm'
    })
    type!: string

    @ApiProperty({
        type: String,
        description: 'Push notifications token. Limited to '+NOTIFICATION_TOKEN_LENGTH_LIMIT+' characters'
    })
    value!: string

}

export class APIAddPushNotificationTokenResponse extends GenericAPISuccessResponse{

    @ApiProperty({
        type: String,
        description: 'Device fingerprint for which a token has been registered',
        example: 'x-chess-ios/35 (iPhone16,2; iOS 17.0.2) 5G'
    })
    dev!: string

}

export class APIRemovePushNotificationTokensRequest {

    @ApiProperty({
        type: String,
        description: 'Push notification token type (e.g. `fcm`, `vapid` or other supported push messaging token type). '+
        'Limited to '+NOTIFICATION_TOKEN_TYPE_CHARLIMIT+' characters',
        example: 'fcm'
    })
    type!: string

}

export class APIRemovePushNotificationTokensResponse extends GenericAPISuccessResponse{}