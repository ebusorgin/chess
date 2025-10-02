import { ChessGameMode, ChessGamePosition } from "./ChessGame.model"


export interface IChessGameInvitation {

    issuer: number
    playside: ChessGamePosition
    iat: number
    mode: ChessGameMode
    recipient: number
    accepted_by: number | null
    rejected_by: number | null
    gameId: number | null

}