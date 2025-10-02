
import { Chess, Square, PieceSymbol } from 'chess-js'
import { StartPositionFEN } from '../../../constants/Board.constants'

const proc = new Chess()

export const UCItoSANmove = (
    fen: string,
    uciMove: string
) => {

    proc.load(fen)
    const match = uciMove.match(
        /(?<from>[abcdefgh][1-8])(?<to>[abcdefgh][1-8])(?<promotion>[rnbqRNBQ])?/
    )
    if(!match) throw new Error('Invalid UCI move notation: '+uciMove+' at FEN '+fen)

    let { from, to, promotion } = match.groups! as {
        from: Square,
        to: Square,
        promotion?: Exclude<PieceSymbol, 'p' | 'k'>
    }

    if(promotion) promotion = promotion.toLowerCase() as Exclude<PieceSymbol, 'p' | 'k'>

    const move = proc.move( promotion ? { from, to, promotion } : { from, to } )

    if(!move) throw new Error('Invalid move '+uciMove+' at FEN '+fen);

    return move.san

}

export const HasCheck = (fen: string) => {

    let chess : Chess | null = new Chess()

    chess.load(fen)

    const check = chess.inCheck()

    chess.clear()

    chess = null

    return check

}

export const UCIMoveToFEN = (
    uciMove: string,
    fromFEN: string = StartPositionFEN
) => {

    proc.load(fromFEN)
    const match = uciMove.match(
        /(?<from>[abcdefgh][1-8])(?<to>[abcdefgh][1-8])(?<promotion>[rnbqRNBQ])?/
    )
    if(!match) throw new Error('Invalid UCI move notation: '+uciMove)

    let { from, to, promotion } = match.groups! as {
        from: Square,
        to: Square,
        promotion?: Exclude<PieceSymbol, 'p' | 'k'>
    }

    const move = proc.move( promotion ? { from, to, promotion } : { from, to } )

    if(!move) throw new Error('Invalid move '+uciMove+' at FEN '+fromFEN);

    return proc.fen()

}

export const UCIhistoryToSANmoves = (
    startFen: string,
    moves: string[]
) => {

    proc.load(startFen)

    const sanMoves : string[] = []

    for(let uciMove of moves) {

        const match = uciMove.match(
            /(?<from>[abcdefgh][1-8])(?<to>[abcdefgh][1-8])(?<promotion>[rnbqRNBQ])?/
        )
        if(!match) throw new Error('Invalid UCI move notation: '+uciMove)

        let { from, to, promotion } = match.groups! as {
            from: Square,
            to: Square,
            promotion?: Exclude<PieceSymbol, 'p' | 'k' | 'K'>
        }

        if(promotion) promotion = promotion.toLowerCase() as Exclude<PieceSymbol, 'p' | 'k'>

        const move = proc.move( promotion ? { from, to, promotion } : { from, to } )

        if(!move) throw new Error('Invalid move '+uciMove+' at FEN '+proc.fen());

        sanMoves.push(move.san)

    }

    return sanMoves

}

export const FENToAvailUCIMoves = (fen: string) => {

    proc.load(fen)

    return proc.moves({ verbose: true }).map(mv => mv.lan)

}