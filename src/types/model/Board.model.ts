

export type FigureType = 
| 'r' // rook black
| 'R' // rook white
| 'n' // nag black
| 'N' // nag white
| 'b' // bishop black
| 'B' // bishop white
| 'q' // queen black
| 'Q' // queen white
| 'k' // king black
| 'K' // king white
| 'p' // pawn black
| 'P' // pawn white
| ''  // empty cell

export interface Board {

    fen: string 
    key: string 
    chess: string[]
    figures: FigureType[][]
    turn: 'white' | 'black'
    lastMove: string
    attemptsLeft?: number

}

export interface ChessEvaluation {

    pawns?:
        { white: { mg: number, eg: number }, black: { mg: number, eg: number } },
    knights?:
        { white: { mg: number, eg: number }, black: { mg: number, eg: number } },
    bishops?:
        { white: { mg: number, eg: number }, black: { mg: number, eg: number } },
    rooks?:
        { white: { mg: number, eg: number }, black: { mg: number, eg: number } },
    queens?:
        { white: { mg: number, eg: number }, black: { mg: number, eg: number } },
    mobility?:
        { white: { mg: number, eg: number }, black: { mg: number, eg: number } },
    kingsafety?:
        { white: { mg: number, eg: number }, black: { mg: number, eg: number } },
    threats?:
        { white: { mg: number, eg: number }, black: { mg: number, eg: number } },
    passed?:
        { white: { mg: number, eg: number }, black: { mg: number, eg: number } },
    space?:
        { white: { mg: number, eg: number }, black: { mg: number, eg: number } },
    
    total:     {
        eg?: number,
        mg?: number,
        classical?: { value: number, side: 'white' | 'black' },
        nnue?: { value: number, side: 'white' | 'black' },
        final: { value: number | 'none', side?: 'white' | 'black' }
    },


}