import { ChessGameMode, ChessGamePosition } from "../../model/ChessGame.model"
import { GameEvent } from "../GameEvent.types"


export interface ChessGameCreatedEvent {

    gameId: number
    mode: ChessGameMode
    fen: string
    moves: string[]
    rating: number
    playingAs: ChessGamePosition

}

export type ChessGameCreatedEventType = GameEvent<'game_created', ChessGameCreatedEvent>