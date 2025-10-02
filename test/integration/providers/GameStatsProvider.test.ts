import 'mocha'
import { GameStatsProvider } from '../../../src/providers/GameStats.provider'
import { ChessGamesFactory } from '../../../src/providers/factory/ChessGames.factory'
import { ProfilesFactory } from '../../../src/providers/factory/Profiles.factory'
import { expect } from 'chai'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { ChessMovesHistoryFactory } from '../../../src/providers/factory/ChessMovesHistory.factory'

describe('GameStatsProvider integration testing', () => {

    const provider = new GameStatsProvider()
    const games = new ChessGamesFactory()
    const moves = new ChessMovesHistoryFactory()
    const profiles = new ProfilesFactory()

    const users = new UsersFactory()

    let u1: number, u2: number

    let g1: number, g2: number, g3: number

    before(async function(){

        await users.init()

        await profiles.init()
        await games.init()
        await moves.init()
        await provider.onApplicationBootstrap()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        //warmup
        await profiles.getUserProfile(u1)
        await profiles.getUserProfile(u2)

        g1 = (await games.createGame('private')).game.id
        g2 = (await games.createGame('private')).game.id
        g3 = (await games.createGame('private')).game.id

    })

    after(async function(){

        //cleanup
        await games.flushAllGames(u1)
        await games.flushAllGames(u2)
        await profiles.destroy()
        await games.destroy()
        await moves.destroy()
        await provider.onApplicationShutdown()

    })

    it('Create multiple finished games for players: should modify games played stats', async function(){


        await games.updateGameStatus(g1, {
            finished: true,
            drawn: false,
            winnerId: u1,
        })

        await games.updateGameStatus(g2, {
            finished: true,
            drawn: false,
            winnerId: u2
        })

        await games.updateGameStatus(g3, {
            finished: true,
            drawn: true,
            winnerId: 0
        })

        for(let gameId of [g1, g2, g3]) {

            await games.assignPlayer(u1, gameId, 'w')
            await games.assignPlayer(u2, gameId, 'b')
            await moves.addToHistory([
                {
                    gameId,
                    move: 'e2e4',
                    by: 'w', result: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
                },
                {
                    gameId,
                    move: 'e7e5',
                    by: 'b', result: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
                }
            ])

        }

        for(let userId of [u1, u2]) {

            const stat = await provider.getGamesPlayedStats(userId, ['w', 'b'], 'all')
            expect(stat.won).eq(1)
            expect(stat.lost).eq(1)
            expect(stat.drawn).eq(1)

        }

    })



})