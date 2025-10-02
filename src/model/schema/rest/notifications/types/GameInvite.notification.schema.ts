import { ApiProperty } from "@nestjs/swagger";
import { APIProfileSchema } from "../../Profiles.schema";
import { IGameInviteNotification } from "../../../../../types/model/notifications/GameInviteNotification.model";
import { base62Encode } from "../../../../../modules/helpers/BaseEncoding.helpers";

const createExampleInvitationToken = (userId) => {
    const buf = Buffer.alloc(16)
    buf.writeBigUInt64BE(BigInt(1), 0)
    buf.writeBigUInt64BE(BigInt(userId), 8)
    return base62Encode(buf)
}

export class APIGameInviteNotificationSchema
implements IGameInviteNotification {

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
        this.token = createExampleInvitationToken(userId)
    }

    @ApiProperty({
        type: APIProfileSchema,
        description: 'Game invitation sender profile'
    })
    from!: APIProfileSchema

    // ignored
    to!: number

    @ApiProperty({
        type: String,
        description: 'Game invitation token',
        example: createExampleInvitationToken(1337)
    })
    token!: string;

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