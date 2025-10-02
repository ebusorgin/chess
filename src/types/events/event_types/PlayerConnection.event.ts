import { GameEvent } from "../GameEvent.types"


export interface PlayerConnectedEvent {

    gameId: number
    userId: number

}

export type PlayerConnectedEventType = GameEvent<'player_connected', PlayerConnectedEvent>

export interface PlayerDisconnectedEvent {

    gameId: number
    userId: number
    exp: number

}

export type PlayerDisconnectedEventType = GameEvent<'player_disconnected', PlayerDisconnectedEvent>