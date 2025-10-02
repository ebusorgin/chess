import { ApiProperty } from "@nestjs/swagger";
import { PlayerJoinedEvent } from "../../../../types/events/event_types/PlayerJoined.event";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { ChessGamePosition } from "../../../../types/model/ChessGame.model";
import { IProfile } from "../../../../types/model/Profile.model";
import { WsProfileSchema } from "./common/WsProfiles.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";


class PlayerJoinedEventBodySchema implements PlayerJoinedEvent {

    @ApiProperty({
        type: Number,
        description: 'ID of game that a player has joined',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: Number,
        description: 'Joined user ID',
        example: 1337
    })
    userId!: number;

    @ApiProperty({
        type: String,
        description: 'Playside of a joined player: `b` or `w`',
        example: 'b'
    })
    playingAs!: ChessGamePosition;

    @ApiProperty({
        type: WsProfileSchema,
        description: 'Joined player profile data'
    })
    profile!: IProfile;

    // include in schema?
    at!: number;

}

class PlayerJoinedEventSchema extends WsServerEvent<'player_joined', PlayerJoinedEvent> {

    @ApiProperty({
        type: String,
        description: 'Event type: `player_joined`',
        example: 'player_joined'
    })
    declare type: 'player_joined'

    @ApiProperty({
        type: PlayerJoinedEventBodySchema,
        description: 'Player joined event body',
    })
    declare data: PlayerJoinedEventBodySchema

}

export class WsPlayerJoinedEvent 
extends WsServerEventMessage {

    @ApiProperty({
        type: PlayerJoinedEventSchema,
        description: 'Player joined event'
    })
    declare body: PlayerJoinedEventSchema;
    
}

export const WsPlayerJoinedOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/player_joined',
    description: 'Event `player_joined`\n\n'+
    'Received from server when someone joins a game that subscribed user participates in. '+
    'Does not include subscriber player himself \n'+
    '(see <a href="#operation-subscribe-events/game_created">events/game_created</a>)',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay'}],
    message: {
        name: 'ServerPlayerJoinedEvent',
        payload: WsPlayerJoinedEvent
    }
}