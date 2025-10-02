import { ChessGameMode } from "../types/model/ChessGame.model"

export const DEFAULT_LIST_FINISHED_GAMES_LIMIT = 5
export const MAX_LIST_FINISHED_GAMES_LIMIT = 100

const MIN_MOVES_FOR_NON_INTERRUPTED_GAME = 2

export const getMinMovesForNonInterruptedGame = () => {

    const minMoves = process.env.MIN_MOVES_FOR_NON_INTERRUPTED_GAME!
    if(!+minMoves && minMoves !== '0') return MIN_MOVES_FOR_NON_INTERRUPTED_GAME
    else return +minMoves

}

export const ImportedGamesGamemodes : ChessGameMode[] = [
    'ai',
]