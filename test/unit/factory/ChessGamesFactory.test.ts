import 'mocha'
import { ChessGamesFactory } from '../../../src/providers/factory/ChessGames.factory'
import { expect } from 'chai'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('ChessGamesFactory unit testing', () => {

    const factory = new ChessGamesFactory()

    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        await factory.init()

    })

    after(async function(){

        await factory.destroy()
        await users.destroy()

    })

    describe('Creating games, assigning players, updating status', () => {

        let gameId: number

        it('Create game: should succeed & produce valid game object', async function(){

            const { game, status } = await factory.createGame('private')
            expect(game).not.undefined
            expect(status).not.undefined

            expect(game.createdAt).above(0).and.lte(new Date().getTime())
            expect(game.id).above(0)
            expect(game.mode).eq('private')
            expect(game.rating).eq(0)

            expect(status.gameId).eq(game.id)
            expect(status.finished).eq(false)
            expect(status.drawn).eq(false)
            expect(status.updatedAt).eq(0)
            expect(status.winnerId).eq(0)

            gameId = game.id

        })

        it('Get game and its status by gameId: should return previously created game', async function(){

            if(!gameId) return this.skip()

            const game = (await factory.getById(gameId))!
            expect(game).not.undefined
            expect(game.createdAt).above(0).and.lte(new Date().getTime())
            expect(game.mode).eq('private')
            expect(game.id).above(0)
            expect(game.rating).eq(0)

            const status = await factory.getStatus(gameId)
            expect(status.gameId).eq(game.id)
            expect(status.finished).eq(false)
            expect(status.drawn).eq(false)
            expect(status.updatedAt).eq(0)
            expect(status.winnerId).eq(0)

        })

        it('Assign same player to both sides: should fail', async function(){

            if(!gameId) return this.skip()

            await factory.assignPlayer(u1, gameId, 'w')

            try {

                await factory.assignPlayer(u1, gameId, 'b')

            } catch(ex) {

                expect((ex as Error).message).contain('already assigned')

            }


        })

        it('Assign same player to same side: should no-op', async function(){

            if(!gameId) return this.skip()

            await factory.assignPlayer(u1, gameId, 'w')

            const players = await factory.getPlayersOfGame(gameId)

            expect(players.length).eq(1)
            expect(players[0].userId).eq(u1)
            expect(players[0].gameId).eq(gameId)
            expect(players[0].position).eq('w')

        })

        it('Assign more players to a game: should succeed & distribute them to opposite positions', async function(){

            if(!gameId) return this.skip()
            
            const black = await factory.assignPlayer(u2, gameId, 'b')

            expect(black.gameId).eq(gameId)
            expect(black.position).eq('b')
            expect(black.userId).eq(u2)
            

        })

        it('Get active games: should succeed & list current yet unfinished game', async function() {

            const active1 = await factory.getLastActiveGames(u1)
            expect(active1.length).eq(1)

            const active2 = await factory.getLastActiveGames(u2)
            expect(active2.length).eq(1)

            const activeCount1 = await factory.countActiveGames(u1, 0)
            expect(activeCount1).eq(1)

            const activeCount2 = await factory.countActiveGames(u2, 0)

            expect(activeCount2).eq(1)

        })

        it('Get active games of various modes: should only list active game of according mode', async function(){

            let active = await factory.getLastActiveGames(u1, ['ai'])
            expect(active.length).eq(0)

            active = await factory.getLastActiveGames(u1, ['private'])
            expect(active.length).eq(1)

            let activeCount = await factory.countActiveGames(u1, 0, ['ai'])
            expect(activeCount).eq(0)

            activeCount = await factory.countActiveGames(u1, 0, ['private'])
            expect(activeCount).eq(1)

        })

        it('Update game status: should succeed', async function(){

            if(!gameId) return this.skip()

            const upd = await factory.updateGameStatus(gameId, {
                finished: true, winnerId: u1
            })

            for(let entry of [upd, await factory.getStatus(gameId)]) {
                expect(entry.drawn).eq(false)
                expect(entry.finished).eq(true)
                expect(entry.winnerId).eq(u1)
                expect(entry.gameId).eq(gameId)
            }

        })

        it('Get active games again: should succeed & list no active games', async function() {

            const active1 = await factory.getLastActiveGames(u1)
            expect(active1.length).eq(0)

            const active2 = await factory.getLastActiveGames(u2)
            expect(active2.length).eq(0)

        })

        it('Get finished games: should include previously finished game for both users', async function(){

            await factory.setGameFinishInfo(gameId, u1, 'win', 'resigned')
            await factory.setGameFinishInfo(gameId, u2, 'loss', 'resigned')

            const finished1 = await factory.getLastFinishedGames(u1, 100, 0, false)

            expect(finished1).lengthOf(1)

            const [f1] = finished1

            expect(f1.gameId).eq(gameId)
            expect(f1.mode).eq('private')
            expect(f1.rating).eq(0)
            expect(f1.position).eq('w')
            expect(f1.result).eq('win')
            expect(f1.reason).eq('resigned')
            expect(f1.opponent).not.undefined
            expect(f1.opponent!.userId).eq(u2)

            const finished2 = await factory.getLastFinishedGames(u2, 100, 0, false)

            expect(finished2).lengthOf(1)

            const [f2] = finished2

            expect(f2.gameId).eq(gameId)
            expect(f2.mode).eq('private')
            expect(f2.rating).eq(0)
            expect(f2.position).eq('b')
            expect(f2.result).eq('loss')
            expect(f2.reason).eq('resigned')
            expect(f2.opponent).not.undefined
            expect(f2.opponent!.userId).eq(u1)

        })

        it('Get finished games with moves: should return no games', async function(){

            const finished1 = await factory.getLastFinishedGames(u1, 100, 0, true)
            expect(finished1).lengthOf(0)

            const finished2 = await factory.getLastFinishedGames(u2, 100, 0, true)
            expect(finished2).lengthOf(0)

        })

        describe('Game stats', () => {

            it('Get player games stats: should succeed & calculate properly from won game', async function(){

                const stats1 = await factory.getPlayedGamesStats(u1, ['w', 'b'], 'all', false)
                expect(stats1.won).eq(1)
                expect(stats1.lost).eq(0)
                expect(stats1.drawn).eq(0)
    
                const stats2 = await factory.getPlayedGamesStats(u2, ['w', 'b'], 'all', false)
                expect(stats2.won).eq(0)
                expect(stats2.lost).eq(1)
                expect(stats2.drawn).eq(0)
    
            })

            it('Get player games stats for only games with moves: should succeed', async function(){

                const stats1 = await factory.getPlayedGamesStats(u1, ['w', 'b'], 'all', true)
                expect(stats1.won).eq(0)
                expect(stats1.lost).eq(0)
                expect(stats1.drawn).eq(0)
    
                const stats2 = await factory.getPlayedGamesStats(u2, ['w', 'b'], 'all', true)
                expect(stats2.won).eq(0)
                expect(stats2.lost).eq(0)
                expect(stats2.drawn).eq(0)

            })

            it('Get finished games count by mode: should count previously played games', async function(){

                const played = await factory.getFinishedGamesCountByMode(u1, 'private', false)
                expect(played).above(0)

            })
            
        })

    })

})