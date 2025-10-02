import { GameEvent } from "../GameEvent.types"


export interface GameProgressEvent {

    gameId: number
    current: number
    max: number

}

export type GameProgressEventType = GameEvent<'game_progress', GameProgressEvent>
