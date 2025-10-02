import { IChessGameMove } from "../../model/ChessGameMoves.model";
import { GameEvent } from "../GameEvent.types";


export interface ChessGameMoveEvent
extends Omit<IChessGameMove, 'result'> {

    // list of valid moves from a current position
    moves: string[]
    result_fen: string
    untilDraw: number

}

export type ChessGameMoveEventType = GameEvent<'move', ChessGameMoveEvent>