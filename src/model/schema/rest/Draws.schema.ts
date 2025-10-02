import { ApiProperty } from "@nestjs/swagger";
import { GenericAPISuccessResponse } from "./Generic.schema";


export class APIDrawOfferRequest {

    @ApiProperty({
        type: Number,
        description: 'Game ID to send a draw request in',
        example: 42
    })
    gameId!: number

}

export class APIDrawOfferResponse extends GenericAPISuccessResponse {}

export class APIDrawAcceptRequest {

    @ApiProperty({
        type: Number,
        description: 'Game ID for which to accept received draw request',
        example: 42
    })
    gameId!: number
    
}

export class APIDrawAcceptResponse extends GenericAPISuccessResponse {}

export class APIDrawDeclineRequest {

    @ApiProperty({
        type: Number,
        description: 'Game ID for which to decline received draw request',
        example: 42
    })
    gameId!: number

}

export class APIDrawDeclineResponse extends GenericAPISuccessResponse {}

