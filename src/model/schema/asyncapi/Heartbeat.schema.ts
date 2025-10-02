import { ApiProperty } from "@nestjs/swagger";
import { WEBSOCKET_PROPOSED_HEARTBEAT_TIMEOUT } from "../../../constants/ConnectionControl.constants";


export class WsHeartbeatServerMessage {

    @ApiProperty({
        type: String,
        description: 'Server message type: `heartbeat`',
        default: 'heartbeat'
    })
    type!: 'heartbeat'

    @ApiProperty({
        type: Number,
        description: 'Heartbeat timeout proposed by a server',
        example: WEBSOCKET_PROPOSED_HEARTBEAT_TIMEOUT
    })
    exp!: number

}