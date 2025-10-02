import { ChessGameMode } from "../../model/ChessGame.model"
import { GameEvent } from "../GameEvent.types"


export interface RatingShiftEvent {

    userId: number
    gameId: number
    mode: ChessGameMode
    from: number
    to: number
    stars: number

}

export type RatingShiftEventType = GameEvent<'rating_shift' | 'opponent_rating_shift', RatingShiftEvent>