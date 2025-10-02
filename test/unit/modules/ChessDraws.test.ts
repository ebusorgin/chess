import 'mocha'
import { ExtendedChessValidator } from '../../../src/modules/helpers/chess/ExtendedChessValidator'
import { UCItoSANmove } from '../../../src/modules/helpers/chess/Notations.helpers'
import { expect } from 'chai'
import { StartPositionFEN } from '../../../src/constants/Board.constants'

describe('ChessDraws unit tests', () => {

    const validator = new ExtendedChessValidator()

    it('Draw by insufficient material', async function(){

        validator.load('6k1/8/5b2/8/8/8/8/7K w - - 0 1')

        expect(validator.isInsufficientMaterial()).true

        validator.load('6k1/8/8/8/8/8/8/7K w - - 0 1')

        expect(validator.isInsufficientMaterial()).true

    })

    it('Draw by 50 moves rule', async function(){

        validator.load('rnbqkb1r/pppppppp/8/6N1/5n2/8/PPPPPPPP/RNBQKB1R b KQkq - 99 50')
        
        expect(validator.isDraw()).false

        validator.move(UCItoSANmove(validator.fen(), 'f4d5'))

        expect(validator.isDraw()).true

        expect(validator.isDrawByFiftyMoves()).true

    })

    it('Stalemate', async function(){

        validator.load('7k/8/5Q2/6K1/8/8/8/8 w - - 0 1')

        expect(validator.isDraw()).false

        validator.move(UCItoSANmove(validator.fen(), 'f6g6'))

        expect(validator.isDraw()).true

        expect(validator.isStalemate()).true

    })

    it('Checkmate', async function(){

        validator.load('6k1/5Q2/6K1/8/8/8/8/8 w - - 0 1')

        expect(validator.isDraw()).false

        validator.move(UCItoSANmove(validator.fen(), 'f7g7'))

        expect(validator.isDraw()).false
        expect(validator.isCheckmate()).true

    })

    it('Threefold repetition', async function(){

        validator.load(StartPositionFEN)

        expect(validator.isDraw()).false

        const moves = [
            'g1f3', 'g8f6',
            'f3g1', 'f6g8',
            'g1f3', 'g8f6',
            'f3g1', //'f6g8',
        ]

        for(let move of moves){
            validator.move(UCItoSANmove(validator.fen(), move))
        }

        expect(validator.isDraw()).false
        expect(validator.isThreefoldRepetition()).false

        validator.move(UCItoSANmove(validator.fen(), 'f6g8'))

        expect(validator.isDraw()).true
        expect(validator.isThreefoldRepetition()).true

    })

})