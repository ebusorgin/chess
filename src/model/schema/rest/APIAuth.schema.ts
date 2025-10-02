import { ApiProperty } from "@nestjs/swagger";
import { GenericAPISuccessResponse } from "./Generic.schema";


export class APIGuestAuthRequestBody {}

class APIAuthTokenResponse 
extends GenericAPISuccessResponse {

    @ApiProperty({
        type: String,
        description: 'Internal authentication access token (JWT)'
    })
    accessToken!: string

}

export class APIGuestAuthResponseBody extends APIAuthTokenResponse {}

export class APIRefreshTokenRequestBody {

    @ApiProperty({
        type: String,
        description: 'Old (expired) token to refresh'
    })
    token!: string

}

export class APIRefreshTokenResponseBody extends GenericAPISuccessResponse {

    @ApiProperty({
        type: String,
        description: 'New access token'
    })
    accessToken!: string

}

export class APIExternalTokenAuthRequestBody {

    @ApiProperty({
        type: String,
        description: 'A token issued by external authentication provider (SDK)'
    })
    token!: string

}

export class APIExternalTokenAuthResponseBody extends APIAuthTokenResponse {

    @ApiProperty({
        type: Number,
        description: 'Authenticated user ID',
        example: 1337
    })
    userId!: number

}