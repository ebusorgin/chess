import { ApiProperty } from "@nestjs/swagger";
import { PlayerConnectedEvent } from "../../../../types/events/event_types/PlayerConnection.event";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";


class PlayerConnectedEventBodySchema
implements PlayerConnectedEvent {

    @ApiProperty({
        type: Number,
        description: 'Game ID a player has reconnected to',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: Number,
        description: 'User ID of a reconnected player',
        example: 1337
    })
    userId!: number;

}

class PlayerConnectedEventSchema extends WsServerEvent<'player_connected', PlayerConnectedEvent> {

    @ApiProperty({
        type: String,
        description: 'Event type: `player_connected`',
        default: 'player_connected'
    })
    declare type: "player_connected";

    @ApiProperty({
        type: PlayerConnectedEventBodySchema,
        description: 'Player connected event body'
    })
    declare data: PlayerConnectedEventBodySchema

}

export class WsPlayerConnectedEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: PlayerConnectedEventSchema,
        description: 'Player connected event'
    })
    declare body: PlayerConnectedEventSchema

}

export const WsPlayerConnectedOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/player_connected',
    description: 'Event `player_connected`\n\n'+
    'Received from server when a previously disconnected game player has reconnected back again. '+
    'Does not send own connect/disconnect events to subscribing users, only to their opponents',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerPlayerConnectedEvent',
        payload: WsPlayerConnectedEvent
    }
}