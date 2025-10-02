import { ChessGamePosition } from "./ChessGame.model"
import { IGameClockData } from "./GameClock.model"


export interface IChessGameMove {

    gameId: number
    by: ChessGamePosition
    orderNum: number // game flow move order number
    move: string // move notation
    result: string // resulting board state
    iat: number // timestamp

}

export interface IChessGameImportedMove {

    move: string // move notation (UCI)
    result: string // resulting board FEN

}

export interface IChessGameMoveWithClock extends IChessGameMove {
    clock: IGameClockData<ChessGamePosition>
}