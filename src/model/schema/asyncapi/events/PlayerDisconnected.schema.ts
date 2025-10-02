import { ApiProperty } from "@nestjs/swagger";
import { PlayerDisconnectedEvent } from "../../../../types/events/event_types/PlayerConnection.event";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { GAMECLOCK_FREEZE_TIMEOUT } from "../../../../constants/ClocksControl.constants";


class PlayerDisconnectedEventBodySchema
implements PlayerDisconnectedEvent {

    @ApiProperty({
        type: Number,
        description: 'Game ID a player has disconnected from',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: Number,
        description: 'User ID of a disconnected player',
        example: 1337
    })
    userId!: number;

    @ApiProperty({
        type: Number,
        description: 'Timeout in milliseconds after which a game will be finished if a disconnected player does not get back online',
        default: GAMECLOCK_FREEZE_TIMEOUT
    })
    exp!: number;

}

class PlayerDisconnectedEventSchema extends WsServerEvent<'player_disconnected', PlayerDisconnectedEvent> {

    @ApiProperty({
        type: String,
        description: 'Event type: `player_disconnected`',
        default: 'player_disconnected'
    })
    declare type: "player_disconnected";

    @ApiProperty({
        type: PlayerDisconnectedEventBodySchema,
        description: 'Player disconnected event body'
    })
    declare data: PlayerDisconnectedEventBodySchema

}

export class WsPlayerDisconnectedEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: PlayerDisconnectedEventSchema,
        description: 'Player disconnected event'
    })
    declare body: PlayerDisconnectedEventSchema

}

export const WsPlayerDisconnectedOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/player_disconnected',
    description: 'Event `player_disconnected`\n\n'+
    'Received from server when a game participant disconnects from a game due to connection problems or application exit. '+
    'Does not send own connect/disconnect events to subscribing users, only to their opponents',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerPlayerDisconnectedEvent',
        payload: WsPlayerDisconnectedEvent
    }
}