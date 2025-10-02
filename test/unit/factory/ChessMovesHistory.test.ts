import 'mocha'
import { expect } from 'chai'
import { ChessMovesHistoryFactory } from '../../../src/providers/factory/ChessMovesHistory.factory'
import { ChessGamesFactory } from '../../../src/providers/factory/ChessGames.factory'

describe('ChessMovesHistoryFactory unit tests', () => {

    const factory = new ChessMovesHistoryFactory()

    const games = new ChessGamesFactory()

    let gameId: number

    before(async function(){

        await games.init()

        gameId = (await games.createGame('private')).game.id

        await factory.init()

    })

    after(async function(){

        await factory.destroy()
        await games.destroy()

    })

    describe('Read & write moves history', () => {

        it('Get moves history for non-existing game: should succeed but produce empty list', async function(){

            const history = await factory.getHistory(-1)

            expect(history.length).eq(0)

        })

        it('Add move to history: should succeed & keep proper sorting order', async function(){

            const moves = await factory.addToHistory([{
                gameId, move: 'e2e4', by: 'w',
                result: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
            }])

            expect(moves[0].by).eq('w')
            expect(moves[0].gameId).eq(gameId)
            expect(moves[0].iat).above(0).and.lte(new Date().getTime())
            expect(moves[0].move).eq('e2e4')
            expect(moves[0].orderNum).eq(0)
            expect(moves[0].result).eq('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')

        })

        it('Get moves history: should list previous move', async function(){

            const history = await factory.getHistory(gameId)
            expect(history.length).eq(1)
            
            const move = history[0]

            expect(move.by).eq('w')
            expect(move.gameId).eq(gameId)
            expect(move.iat).above(0).and.lte(new Date().getTime())
            expect(move.move).eq('e2e4')
            expect(move.orderNum).eq(0)
            expect(move.result).eq('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')

        })

        it('Get last move: should refer to first move', async function(){

            const last = await factory.getLastMove(gameId)
            expect(last).not.undefined
            expect(last!.orderNum).eq(0)

        })

        it('Add another move: should increment orderNum', async function(){

            const moves = await factory.addToHistory([{
                gameId, move: 'e7e5', by: 'b',
                result: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
            }])

            expect(moves[0].by).eq('b')
            expect(moves[0].gameId).eq(gameId)
            expect(moves[0].iat).above(0).and.lte(new Date().getTime())
            expect(moves[0].move).eq('e7e5')
            expect(moves[0].orderNum).eq(1)
            expect(moves[0].result).eq('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2')

        })
        
        it('Get moves history: should list both prev moves and keep sorting by orderNum', async function(){

            const history = await factory.getHistory(gameId)
            expect(history.length).eq(2)
            
            const move1 = history[0]

            expect(move1.by).eq('w')
            expect(move1.gameId).eq(gameId)
            expect(move1.iat).above(0).and.lte(new Date().getTime())
            expect(move1.move).eq('e2e4')
            expect(move1.orderNum).eq(0)
            expect(move1.result).eq('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')

            const move2 = history[1]

            expect(move2.by).eq('b')
            expect(move2.gameId).eq(gameId)
            expect(move2.iat).above(0).and.lte(new Date().getTime())
            expect(move2.move).eq('e7e5')
            expect(move2.orderNum).eq(1)
            expect(move2.result).eq('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2')

        })

        it('Get last move: should refer to second move', async function(){

            const last = await factory.getLastMove(gameId)
            expect(last).not.undefined
            expect(last!.orderNum).eq(1)

        })

        it('Clear game history: should succeed', async function(){

            await factory.clearHistory(gameId)

            const history = await factory.getHistory(gameId)
            expect(history.length).eq(0)

        })

    })

})