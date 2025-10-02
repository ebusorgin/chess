import { GameEvent } from "../GameEvent.types"

export type ChessGameFinishResult =
| 'win'
| 'loss'
| 'draw'
| 'interrupt'

export const SupportedChessGameFinishResults : ChessGameFinishResult[] =
['win', 'loss', 'draw', 'interrupt']

type ChessGameWinLossReason =
| 'resigned' // one of players resigned from a game
| 'clock_expiry' // one of players have had move clock expired
| 'checkmate' // one of players won by capturing all opponent pieces
| 'disconnect_timeout'



type ChessGameDrawReason =
| 'approved_draw' // draw has been issued by agreement between all players of a game
| 'auto_draw_repetition' // draw has been issued automatically due to repetitive moves without captures (threefold repetition)
| 'auto_draw_50moves'
| 'stalemate'

| 'auto_draw_insufficient_material'



export type ChessGameFinishReason = ChessGameWinLossReason | ChessGameDrawReason


export const SupportedChessGameFinishReasons : ChessGameFinishReason[] =
[
    // reasons for lost/won games
    'resigned',
    'clock_expiry',
    'disconnect_timeout',
    'checkmate',
    // reasons for drawn games
    'approved_draw',
    'auto_draw_repetition',
    'auto_draw_50moves',
    'stalemate',
    'auto_draw_insufficient_material',
        
]

export interface GameFinishedEvent {

    gameId: number
    result: ChessGameFinishResult
    reason: ChessGameFinishReason

}

export type GameFinishedEventType = GameEvent<'game_finished', GameFinishedEvent>