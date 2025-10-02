import { GameEvent } from "../GameEvent.types"


export interface ChessDrawRequestEvent {

    gameId: number
    atMove: number

}

export type ChessDrawRequestEventType = GameEvent<'draw_offer', ChessDrawRequestEvent>

export interface ChessDrawDeclinedEvent {

    gameId: number
    atMove: number

}

export type ChessDrawDeclinedEventType = GameEvent<'draw_declined', ChessDrawDeclinedEvent>