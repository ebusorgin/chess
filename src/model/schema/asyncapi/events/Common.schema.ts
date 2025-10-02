import { ApiProperty } from "@nestjs/swagger"
import { randomUUID } from "crypto"
import { GameEvent } from "../../../../types/events/GameEvent.types"
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi"

export class WsServerEvent<EventType extends string, EventDataType extends {[key: string]: any}>
implements Omit<GameEvent<EventType, EventDataType>, 'id'> {

    @ApiProperty({
        type: String,
        description: 'Event type',
    })
    type!: EventType

    @ApiProperty({
        type: Object,
        description: 'Event data',
    })
    data!: EventDataType

}

export class WsServerEventMessage {

    @ApiProperty({
        type: String,
        description: 'Server message type: `event`',
        default: 'event'
    })
    type!: 'event'

    @ApiProperty({
        type: String
    })

    @ApiProperty({
        type: String,
        description: 'Event ID. Used in further delivery and processing acknowledgement message from client.',
        example: randomUUID()
    })
    id!: string

    @ApiProperty({
        type: WsServerEvent,
        description: 'Event body',
    })
    body!: WsServerEvent<string, {}>

}

export const WsEventsOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events',
    description: 'Real-time event transmission from server to client. Requires a reaction with `ack` client message '+
                'on each message of this type after an event is successfully processed on client side.\n\n'+
                'Server does not manage events idempotency: if client-side event handler is still processing an event '+
                'while a connection is being reset in background without acknowledging a delivery, '+
                'same event with same id will be delivered again in next client connection.',
    message: {
        name: 'ServerEventMessage',
        payload: WsServerEventMessage
    }
}