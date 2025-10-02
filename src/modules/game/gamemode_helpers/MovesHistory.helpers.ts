import { ClockIncreasePerMove, ClockInitialTimePerGamemode } from "../../../constants/ClocksControl.constants";
import { ChessGamePosition, IChessGame } from "../../../types/model/ChessGame.model";
import { IChessGameMove } from "../../../types/model/ChessGameMoves.model";
import { IGameClockData } from "../../../types/model/GameClock.model";


export const hydrateMovesHistoryWithClockData = (
    game: IChessGame,
    history: IChessGameMove[],
) => {

    if(!history.length) return []

    const mode = game.mode,
        initial = ClockInitialTimePerGamemode[mode],
        add = ClockIncreasePerMove[mode]

    let clockDecrement : IGameClockData<ChessGamePosition> = {
            w: initial,
            b: initial,
            next: history[0].result.match(/^W/) ? 'w' : 'b'
        }, lastMove = game.createdAt

    return history
        .sort((m1, m2) => m1.orderNum < m2.orderNum ? -1 : 1)
        .map((move) => {

            clockDecrement[move.by] -= move.iat - lastMove
            lastMove = move.iat
            const nextPlayside = move.result.match(/^W/) ? 'w' : 'b'
            if(clockDecrement.next != nextPlayside) clockDecrement[move.by] += add
            clockDecrement.next = nextPlayside

            return {...move, clock: {...clockDecrement}}

    })

}