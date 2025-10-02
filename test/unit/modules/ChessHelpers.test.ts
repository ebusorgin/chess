import { expect } from 'chai';
import 'mocha/mocha'
import { StartPositionFEN } from '../../../src/constants/Board.constants';
import { parseEvalData } from '../../../src/modules/helpers/chess/Eval.helpers';
import { HasCheck, UCIhistoryToSANmoves, UCItoSANmove } from '../../../src/modules/helpers/chess/Notations.helpers';
import { HasOnlyKingOnBoard } from '../../../src/modules/helpers/chess/FENToBoard.helpers';

describe('ChessHelpers unit testing', () => {

    describe('Eval parsing', () => {

        it('Parse arbitrary eval output from Stockfish (NNUE enabled): should succeed', () => {

            const nnueOut = `info string NNUE evaluation using nn-ad9b42354671.nnue enabled

            Contributing terms for the classical eval:
            +------------+-------------+-------------+-------------+
            |    Term    |    White    |    Black    |    Total    |
            |            |   MG    EG  |   MG    EG  |   MG    EG  |
            +------------+-------------+-------------+-------------+
            |   Material |  ----  ---- |  ----  ---- |  0.00  0.00 |
            |  Imbalance |  ----  ---- |  ----  ---- |  0.00  0.00 |
            |      Pawns |  0.23 -0.04 |  0.23 -0.04 |  0.00  0.00 |
            |    Knights | -0.04 -0.19 | -0.04 -0.19 |  0.00  0.00 |
            |    Bishops | -0.00 -0.37 | -0.00 -0.37 |  0.00  0.00 |
            |      Rooks | -0.26 -0.06 | -0.26 -0.06 |  0.00  0.00 |
            |     Queens |  0.00  0.00 |  0.00  0.00 |  0.00  0.00 |
            |   Mobility | -0.88 -1.15 | -0.88 -1.15 |  0.00  0.00 |
            |King safety |  0.91 -0.11 |  0.91 -0.11 |  0.00  0.00 |
            |    Threats |  0.00  0.00 |  0.00  0.00 |  0.00  0.00 |
            |     Passed |  0.00  0.00 |  0.00  0.00 |  0.00  0.00 |
            |      Space |  0.40  0.00 |  0.40  0.00 |  0.00  0.00 |
            |   Winnable |  ----  ---- |  ----  ---- |  0.00  0.00 |
            +------------+-------------+-------------+-------------+
            |      Total |  ----  ---- |  ----  ---- |  0.00  0.00 |
            +------------+-------------+-------------+-------------+

            NNUE derived piece values:
            +-------+-------+-------+-------+-------+-------+-------+-------+
            |   r   |   n   |   b   |   q   |   k   |   b   |   n   |   r   |
            | -12.6 | -9.72 | -11.0 | -14.8 |       | -11.0 | -9.53 | -13.3 |
            +-------+-------+-------+-------+-------+-------+-------+-------+
            |   p   |   p   |   p   |   p   |   p   |   p   |   p   |   p   |
            | -1.23 | -1.96 | -1.81 | -1.92 | -2.06 | -2.56 | -2.06 | -1.08 |
            +-------+-------+-------+-------+-------+-------+-------+-------+
            |       |       |       |       |       |       |       |       |
            |       |       |       |       |       |       |       |       |
            +-------+-------+-------+-------+-------+-------+-------+-------+
            |       |       |       |       |       |       |       |       |
            |       |       |       |       |       |       |       |       |
            +-------+-------+-------+-------+-------+-------+-------+-------+
            |       |       |       |       |       |       |       |       |
            |       |       |       |       |       |       |       |       |
            +-------+-------+-------+-------+-------+-------+-------+-------+
            |       |       |       |       |       |       |       |       |
            |       |       |       |       |       |       |       |       |
            +-------+-------+-------+-------+-------+-------+-------+-------+
            |   P   |   P   |   P   |   P   |   P   |   P   |   P   |   P   |
            | +1.14 | +1.73 | +1.61 | +1.80 | +1.87 | +2.32 | +2.02 | +0.69 |
            +-------+-------+-------+-------+-------+-------+-------+-------+
            |   R   |   N   |   B   |   Q   |   K   |   B   |   N   |   R   |
            | +9.56 | +7.38 | +7.74 | +10.2 |       | +8.30 | +7.32 | +9.87 |
            +-------+-------+-------+-------+-------+-------+-------+-------+

            NNUE network contributions (White to move)
            +------------+------------+------------+------------+
            |   Bucket   |  Material  | Positional |   Total    |
            |            |   (PSQT)   |  (Layers)  |            |
            +------------+------------+------------+------------+
            |  0         |     0.00   |  +  2.16   |  +  2.16   |
            |  1         |     0.00   |  +  0.29   |  +  0.29   |
            |  2         |     0.00   |  +  0.16   |  +  0.16   |
            |  3         |     0.00   |  +  0.73   |  +  0.73   |
            |  4         |     0.00   |  +  0.60   |  +  0.60   |
            |  5         |     0.00   |  +  0.56   |  +  0.56   |
            |  6         |     0.00   |  +  0.57   |  +  0.57   |
            |  7         |     0.00   |  +  0.33   |  +  0.33   | <-- this bucket is used
            +------------+------------+------------+------------+


            Classical evaluation   +0.00 (white side)
            NNUE evaluation        +0.33 (white side)
            Final evaluation       +0.43 (white side) [with scaled NNUE, hybrid, ...]
           
            `

            const parsed = parseEvalData(nnueOut)

            console.log(parsed)

            expect(parsed.total.nnue).not.undefined
            expect(parsed.total.nnue!.value).eq(0.33)
            expect(parsed.total.nnue!.side).eq('white')

            expect(parsed.total.final.value).eq(0.43)
            expect(parsed.total.final.side).eq('white')

        })

        it('Parse unavailable evaluation output from stockfish (in-check): should succeed & represent as zero shift', () => {

            const unavailOut = `info string NNUE evaluation using nn-ad9b42354671.nnue enabled

            Final evaluation: none (in check)
            `

            const parsed = parseEvalData(unavailOut)

            console.log(parsed)

            expect(parsed.total.final.value).eq('none')
            expect(parsed.total.final.side).undefined

        })

    })

    describe('UCI-SAN move notation utils', () => {

        it('`e2e4` (pawn) -> `e4`', () => {

            const san = UCItoSANmove(StartPositionFEN, 'e2e4')

            expect(san).eq('e4')

        })

        it('`e1c1` (long castling / white) -> `O-O-O`', () => {

            const san = UCItoSANmove('r3kbnr/pbpqpppp/1pnp4/8/8/1PNP4/PBPQPPPP/R3KBNR w KQkq - 6 6', 'e1c1')

            expect(san).eq('O-O-O')

        })

        it('`e1g1` (short castling / white) -> `O-O', () => {

            const san = UCItoSANmove('rnbqk2r/pppp1ppp/3bpn2/8/8/3BPN2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'e1g1')

            expect(san).eq('O-O')

        })

        it('`g1f3` (nag / white) -> `Nf3`', () => {

            const san = UCItoSANmove(StartPositionFEN, 'g1f3')

            expect(san).eq('Nf3')

        })

        it('`e5d6` (white pawn / en passant) -> `exd6`', () => {

            const san = UCItoSANmove('rnbqkbnr/ppp2ppp/4p3/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3', 'e5d6')

            expect(san).eq('exd6')

        })

        it('`c3e2` (first of two white nag move variants) -> `Nce2`', () => {

            const san = UCItoSANmove('rnbqkbnr/ppp2ppp/3pp3/8/8/2N1P3/PPPP1PPP/R1BQKBNR w KQkq - 0 3', 'c3e2')

            expect(san).eq('Nce2')

        })

        it('`g1e2` (second of two white nag move variants) -> `Nge2`', () => {

            const san = UCItoSANmove('rnbqkbnr/ppp2ppp/3pp3/8/8/2N1P3/PPPP1PPP/R1BQKBNR w KQkq - 0 3', 'g1e2')

            expect(san).eq('Nge2')

        })

        it('`a7a8Q` (pawn promotion without capture, checker) -> `a8=Q+`', () => {

            const san = UCItoSANmove('3k4/P7/8/8/8/8/8/2K5 w - - 1 60', 'a7a8Q')

            expect(san).eq('a8=Q+')

        })

        it('`a7b8Q` (pawn promotion with capture, no checker) -> `axb8=N`', () => {

            const san = UCItoSANmove('1r1k4/P7/8/8/8/8/8/2K5 w - - 1 60', 'a7b8N')

            expect(san).eq('axb8=N')

        })

        it('`e4g5` (nag advance to stalemate) - > `Ng5`', () => {

            const san = UCItoSANmove('6k1/3N4/5B2/8/4N3/8/8/K7 w - - 7 62', 'e4g5')

            expect(san).eq('Ng5')

        })

        it('`d7d6` (horizontal same piece / rook) -> `R7d6`', () => {

            const san = UCItoSANmove('7k/3R4/8/8/8/8/8/K2R4 w - - 0 1', 'd7d6')

            expect(san).eq('R7d6')

        })

        it('`g3e4` (horizontal same piece / nag) -> `N3e4`', () => {

            const san = UCItoSANmove('6k1/8/8/6N1/8/6N1/8/6K1 w - - 0 1', 'g3e4')

            expect(san).eq('N3e4')

        })

        it('`[e2e4, e7e5]` (pawns advance, full move) -> [e4, e5]', () => {

            const [hmv1, hmv2] = UCIhistoryToSANmoves(StartPositionFEN, ['e2e4', 'e7e5'])

            expect(hmv1).eq('e4')
            expect(hmv2).eq('e5')

        })

    })

    describe('HasOnlyKing helper function', () => {

        it('Call HasOnlyKing on board with only a king for black: should return "black"', () => {

            const result = HasOnlyKingOnBoard('8/8/8/1NN1k3/8/8/3R4/K7 w - - 0 1')

            expect(result).eq('black')

        })
        it('Call HasOnlyKing on board with only a king for white: should return "white"', () => {

            const result = HasOnlyKingOnBoard('8/8/8/1nn1k3/8/8/3n4/K7 w - - 0 1')

            expect(result).eq('white')

        })
        it('Call HasOnlyKing on board with only aking on both sides: should return "both"', () => {

            const result = HasOnlyKingOnBoard('8/8/8/4k3/8/8/8/K7 w - - 0 1')

            expect(result).eq('both')
            
        })
        it('Call HasOnlyKing on board with more that a king on each side: should return false', () => {

            const result = HasOnlyKingOnBoard('8/8/1r6/2N1k3/8/8/8/K7 w - - 0 1')

            expect(result).eq(false)

        })

    })

    describe('HasCheck helper', () => {

        const fens = [
            '2rk4/1K3Q2/2q5/8/3b4/8/8/8 w - - 0 1'
        ];

        for(let fen of fens)
        it('Check '+fen+' for having a check: should be true', () => {

            const check = HasCheck(fen)

            expect(check).eq(true)

        })

        const noCheckFens = [
            '2rk4/5Q2/2q5/8/3b4/8/K7/8 w - - 0 1'
        ]

        for(let fen of noCheckFens)
        it('Check '+fen+' for having a check: should be false', () => {

            const check = HasCheck(fen)

            expect(check).eq(false)

        })

    })


})