import { ChessGameFinishReason, ChessGameFinishResult } from "../events/event_types/GameFinished.event"

export type ChessGameMode =
| 'lesson' // lessons
| 'puzzle' // puzzles
| 'ai' // vs ai
| 'private' // vs friend
| 'online' // online matchmaking

export const SupportedChessGameModes : ChessGameMode[] =
[ 'puzzle', 'lesson', 'online', 'private', 'ai' ]

export type ChessGamePosition =
| 'w'
| 'b'

export interface IChessGame {

    id: number
    mode: ChessGameMode
    createdAt: number
    rating: number

}

// for games that involve more than 2 players (e.g. some custom games), game players must be normalized into separate entity
export interface IChessGamePlayer {

    userId: number // 0 = AI
    gameId: number
    position: ChessGamePosition
    resigned: boolean
    
}

export interface IChessGameStatus {

    gameId: number
    finished: boolean
    drawn: boolean
    winnerId: number
    updatedAt: number

}

export interface IChessGameFinishInfo {

    gameId: number
    userId: number
    result: ChessGameFinishResult
    reason: ChessGameFinishReason

}

export interface ChessActiveGamesListEntry {
    gameId: number
    position: ChessGamePosition
    mode: ChessGameMode
    rating: number
    createdAt: number
}

export interface ChessFinishedGamesListEntry {
    gameId: number
    position: ChessGamePosition
    opponent?: IChessGamePlayer
    mode: ChessGameMode
    rating: number
    result: ChessGameFinishResult
    reason: ChessGameFinishReason
    createdAt: number
}