import { ChessGameMode } from "./ChessGame.model"


export interface IRatingEntry {

    userId: number
    mode: ChessGameMode
    value: number

}

export interface IRatingStatRecord {

    userId: number
    mode: ChessGameMode
    value: number
    period: number

}