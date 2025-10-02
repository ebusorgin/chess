import { ApiProperty } from "@nestjs/swagger"
import { createJWTAuthToken } from "../../../providers/guards/JWTAuth.provider"

export class WsAuthRequestClientMessage {

    @ApiProperty({
        type: String,
        description: 'Client message type: `auth`',
        default: 'auth'
    })
    type!: 'auth'

    @ApiProperty({
        type: String,
        description: 'Auth token (JWT)',
        default: createJWTAuthToken('1337')
    })
    token!: string
    
}

export class WsBadRequestServerMessage {

    @ApiProperty({
        type: String,
        description: 'Server message type (`bad_request`)',
        default: 'bad_request'
    })
    type!: 'bad_request'

    @ApiProperty({
        type: String,
        description: 'Data formatting error or other error description'
    })
    error!: string

}

type WsAuthErrorCode = 
| 'AUTH_TOKEN_INVALID'
| 'CONCURRENT_LOGIN'
| 'AUTH_REQUIRED'
| 'RESTRICTED' // banned

const SupportedAuthErrorCodes: WsAuthErrorCode[] = [
    'AUTH_REQUIRED',
    'AUTH_TOKEN_INVALID',
    'CONCURRENT_LOGIN',
    'RESTRICTED',
]

export class WsAuthErrorServerMessage {

    @ApiProperty({
        type: String,
        description: 'Server message type: `auth_error`',
        default: 'auth_error'
    })
    type!: 'auth_error'

    @ApiProperty({
        type: String,
        description: 'Additional information about auth revokation reason'
    })
    error!: string

    @ApiProperty({
        type: String,
        description: 'Error code for client-side handling. Supported error codes: '+
            SupportedAuthErrorCodes.map(code => '`'+code+'`').join(', '),
        example: 'AUTH_REQUIRED'
    })
    code!: WsAuthErrorCode

}

export class WsServerHelloMessage {

    @ApiProperty({
        type: String,
        description: 'Server message type: `hello`',
        default: 'hello'
    })
    type!: 'hello'

}