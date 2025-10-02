import { AIDifficultyLevel } from "../../constants/AIGames.constants"
import { ChessGamePosition } from "./ChessGame.model"


export interface IAutomatedMoveRequest {

    gameId: number
    position: ChessGamePosition
    fen: string
    difficulty: AIDifficultyLevel
    retries?: number

}

export interface IAutomatedMoveResponse {

    gameId: number
    position: ChessGamePosition
    moves: [move: string, resultState: string][]

}