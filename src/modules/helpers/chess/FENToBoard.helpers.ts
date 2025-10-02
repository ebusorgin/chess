import { StartPositionFEN } from "../../../constants/Board.constants";
import { FigureType } from "../../../types/model/Board.model";
import { ChessGamePosition } from "../../../types/model/ChessGame.model";



export const FENtoBoard = (fen: string) => {

    const board : string[][] = [];

    for (let i = 0; i < 8; i++) {
        board[i] = [];
    }

    if (fen === 'start') fen = StartPositionFEN; // eslint-disable-line

    let rank = 0;
    let file = 0;
    let fenIndex = 0;

    let fenChar;
    let count;

    while (fenIndex < fen.length) {
        fenChar = fen[fenIndex];

        if (fenChar === ' ') {
            break; // ignore the rest
        }

        if (fenChar === '/') {
            rank++;
            file = 0;
            fenIndex++;
            continue;
        }

        if (isNaN(parseInt(fenChar, 10))) {

            board[rank][file] = fenChar;
            file++;

        } else {

            count = parseInt(fenChar, 10);
            for (let i = 0; i < count; i++) {
                board[rank][file] = '';
                file++;
            }

        }

        fenIndex++;
    }

    return board as FigureType[][]

}

export const HasOnlyKingOnBoard = (fen: string) => {

    const figuresChunk = fen.replace(/\s.+/, '')

    const wNotOnlyKing = !!figuresChunk.match(/[RNBQP]/),
        bNotOnlyKing = !!figuresChunk.match(/[rnbqp]/)

    if(!bNotOnlyKing && !wNotOnlyKing) return 'both'

    return !bNotOnlyKing ? 'black' : !wNotOnlyKing ? 'white' : false

}

export interface CastlingAbilities {
    black: {
        oo: boolean,
        ooo: boolean
    }
    white: {
        oo: boolean,
        ooo: boolean
    }
}

const castlingMatchedNotations = {
    black: {
        oo: ['k', 'h'],
        ooo: ['q', 'a']
    },
    white: {
        oo: ['K', 'H'],
        ooo: ['Q', 'A']
    }
}

export const FENtoCastling = (fen: string) : CastlingAbilities => {

    if (fen === 'start') fen = StartPositionFEN; // eslint-disable-line

    const castling : CastlingAbilities = {
            black: { oo: false, ooo: false },
            white: { oo: false, ooo: false }
        },
        meta = fen.split(/\s+/g, 3)[2]

    if(!meta) throw new Error('Cannot get castling metadata from FEN '+fen)

    for(let side of ['black', 'white'] as ('black' | 'white')[])
        for(let type of ['oo', 'ooo'] as ('oo' | 'ooo')[])
            for(let kind of castlingMatchedNotations[side][type])
                for(let char of meta)
                    if(char == kind) castling[side][type] = true

    return castling

}

export const isEqualCastling = (fen1: string, fen2: string) => {

    const c1 = FENtoCastling(fen1), c2 = FENtoCastling(fen2)

    return c1.black.oo == c2.black.oo &&
        c1.black.ooo == c2.black.ooo &&
        c1.white.oo == c2.white.oo &&
        c1.white.ooo == c2.white.ooo

}

export const FENtoMoveCounters = (fen: string) => {

    const { half, full } = (
            fen.match(/(?<half>\d+)\s+(?<full>\d+)(\s+)?$/i) || { groups: { half: '0', full: '0' } }
        ).groups as { half: string, full: string }

    return { half: +half, full: +full }

}

export const FENtoTotalHalfMoves = (fen: string) => {

    const { half, full } = FENtoMoveCounters(fen)

    return (full - 1) * 2 + (half % 2)

}

export const FENtoTurnSide = (fen: string) => (fen.match(/\s+b\s+/) ? 'b' : 'w') as ChessGamePosition
