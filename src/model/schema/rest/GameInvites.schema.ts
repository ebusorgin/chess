import { ApiProperty } from "@nestjs/swagger";
import { ChessGamePosition } from "../../../types/model/ChessGame.model";
import { GenericAPISuccessResponse } from "./Generic.schema";
import { base62Encode } from "../../../modules/helpers/BaseEncoding.helpers";


export class APICreateGameInviteRequest {

    @ApiProperty({
        type: String,
        description: 'Playside of a player creating an invitation. Can be `w`, `b` or `any`',
        example: 'any'
    })
    playAs!: ChessGamePosition

}

const createExampleInvitationToken = () => {
    const buf = Buffer.alloc(16)
    buf.writeBigUInt64BE(BigInt(1), 0)
    buf.writeBigUInt64BE(BigInt(1337), 8)
    return base62Encode(buf)
}

export class APICreateGameInviteResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: String,
        description: 'Invitation token',
        example: createExampleInvitationToken()
    })
    token!: string

}

export class APIAcceptGameInviteRequest {

    @ApiProperty({
        type: String,
        description: 'Invitation token',
        example: createExampleInvitationToken()
    })
    token!: string

}

export class APIAcceptGameInviteResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: Number,
        description: 'Game ID to which an invitation has been accepted'
    })
    gameId!: number

}

export class APIRejectGameInviteRequest {

    @ApiProperty({
        type: String,
        description: 'Invitation token',
        example: createExampleInvitationToken()
    })
    token!: string

}

export class APIRejectGameInviteResponse extends GenericAPISuccessResponse {}

export class APISendGameInviteRequest {

    @ApiProperty({
        type: Number,
        description: 'User ID to send a private game invitation to'
    })
    userId!: number

    @ApiProperty({
        type: String,
        description: 'Playside of a player creating an invitation. Can be `w`, `b` or `any`',
        example: 'any'
    })
    playAs!: ChessGamePosition

}

export class APISendGameInviteResponse extends GenericAPISuccessResponse {}

export class APISendAwaitedGameInviteResponse extends APISendGameInviteResponse {

    @ApiProperty({
        type: String,
        description: 'Game invite response type: `accepted`, `rejected`, `expired` or `cancelled`'
    })
    type!: 'accepted' | 'rejected' | 'expired' | 'cancelled'

    @ApiProperty({
        type: Number,
        description: 'Created game ID. Defaults to `0` unless invite receiver has accepted an invitation within given time'
    })
    gameId!: number

}

export class APICancelOutgoingPendingInvitesRequest {}

export class APICancelOutgoingPendingInvitesResponse extends GenericAPISuccessResponse {}