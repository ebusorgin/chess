import { HttpStatus } from "@nestjs/common"
import { ApiProperty, ApiResponse } from "@nestjs/swagger"

export class GenericAPIError {

    @ApiProperty({
        type: Boolean,
        description: 'Operation status',
        default: false
    })
    success!: boolean

    @ApiProperty({
        type: String,
        description: 'Error description'
    })
    error!: string

    stack?: string
    
}

export class GenericAPISuccessResponse {

    @ApiProperty({
        type: Boolean,
        description: 'Operation status',
        default: true
    })
    success!: boolean

    error?: never

}

export class GenericRateLimitedResponse extends GenericAPIError {

    @ApiProperty({
        type: Number,
        description: 'Applied request limit expiration in milliseconds'
    })
    retryIn!: number

}

export class GenericPaywallLimitResponse extends GenericAPIError {

    @ApiProperty({
        type: Number,
        description: 'Paywall time limit expiry (in milliseconds). Used in only time limited paywalled actions (e.g. N times a day)',
        required: false
    })
    retryIn?: number

}

export const GenericBadRequestResponse = () => ApiResponse({
    type: () => GenericAPIError,
    status: HttpStatus.BAD_REQUEST,
    description: 'Bad request. See `error` response property for more information'
})

export const GenericNotFoundResponse = () => ApiResponse({
    type: () => GenericAPIError,
    status: HttpStatus.NOT_FOUND,
    description: 'Requested data has not been found'
})

export const ServerErrorResponse = () => ApiResponse({
    type: () => GenericAPIError,
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Internal server error. See `error` response field for more information'
})

export const RateLimitResponse = (limit: number, per: number) => ApiResponse({
    type: () => GenericRateLimitedResponse,
    status: HttpStatus.TOO_MANY_REQUESTS,
    description: `Reached request rate limit for this API method: ${limit} per ${per}ms`
})

export const PaywallResponse = () => ApiResponse({
    type: () => GenericPaywallLimitResponse,
    status: HttpStatus.PAYMENT_REQUIRED,
    description: 'A purchase or paid content subscription is required from user for further access to this method'
})