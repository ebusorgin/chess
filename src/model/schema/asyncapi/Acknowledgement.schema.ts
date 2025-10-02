import { ApiProperty } from "@nestjs/swagger";
import { randomUUID } from "crypto";


export class WsClientAckMessage {

    @ApiProperty({
        type: String,
        description: 'Client message type: `ack`',
        default: 'ack'
    })
    type!: 'ack'

    @ApiProperty({
        type: String,
        description: 'Event ID to apply an ack-pull for',
        example: randomUUID()
    })
    event_id!: string

}
