process.argv.push('name=test')

import 'mocha'
import { expect } from 'chai'
import { DesksProvider } from '../../../src/providers/Desks.provider'
import { MatchmakingProvider } from '../../../src/providers/Matchmaking.provider'
import { GameFlowHandlersProvider } from '../../../src/providers/GameFlowHandlers.provider'
import { GameClockHandlersProvider } from '../../../src/providers/GameClockHandlers.provider'
import { ScheduledTasksManager } from '../../../src/providers/misc/ScheduledTasks.provider'
import { PaywallProvider } from '../../../src/providers/Paywall.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { PrivateGameHandlersProvider } from '../../../src/providers/PrivateGames.provider'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'

describe('DesksProvider integration tests', () => {

    const provider = new DesksProvider()

    before(async function(){

        await provider.onApplicationBootstrap()

    })

    after(async function(){

        await provider.onApplicationShutdown()

    })

    describe('Updating win counters on game finish', () => {

        const users = new UsersFactory()

        let u1: number, u2: number

        const games = new GameFlowHandlersProvider()
        const profiles = new ProfileDataProvider()
        const stm = new ScheduledTasksManager()
        const clocks = new GameClockHandlersProvider(games, stm)
        const pw = new PaywallProvider()

        before(async function(){

            await users.init()

            const [user1, user2] = await Promise.all([
                users.createUser(), users.createUser()
            ])

            u1 = user1.id; u2 = user2.id

            await profiles.onApplicationBootstrap()
            await pw.onApplicationBootstrap()
            await games.onApplicationBootstrap()
            await clocks.onApplicationBootstrap()

        })

        after(async function(){

            await Promise.all([
                clocks.onApplicationShutdown(),
                games.onApplicationShutdown(),
                profiles.onApplicationShutdown(),
                pw.onApplicationShutdown()
            ])

        })

        //TODO: move to common helpers
        const simulateGameMovesBeforeResign = async (gameId: number, white: number, black: number) => {

            await games.makeMove(white, gameId, 'e2e4')
            await games.makeMove(black, gameId, 'e7e5')
            
        }

        describe('Matchmaking games & updating win counters', async function(){

            const mm = new MatchmakingProvider(games, clocks, pw)
    
            before(async function(){
                
                await mm.onApplicationBootstrap()
    
            })
    
            after(async function(){
    
                await mm.onApplicationShutdown()
    
            })
    
            it('Create matchmaking game & resign: should update wins counter for current active desk of winning player', async function(){
    
                const gameId = await mm.createMatchmakingGame([u1, u2], [0,0])

                const players = await games.getAllPlayers(gameId),
                    wp = players.find(p => p.position == 'w')!,
                    bp = players.find(p => p.position == 'b')!

                await simulateGameMovesBeforeResign(gameId, wp.userId, bp.userId)

                await games.resign(gameId, u2)
    
                // let it cool! (wait for counters update in background)
                await new Promise(r => setTimeout(r, 100))
    
                const desk = await provider.getActiveDesk(u1)
    
                expect(desk.wins).eq(1)
    
            })
    
        })

        describe('Private games & updating win counters', () => {

            const pg = new PrivateGameHandlersProvider(games, clocks, profiles)

            before(async function(){

                await pg.onApplicationBootstrap()

            })

            after(async function(){

                await pg.onApplicationShutdown()

            })

            it('Create private game & resign: should update wins counter for current active desk of winning player', async function(){

                const { token } = await pg.createInvitation(u1, 'w'),
                    game = await pg.acceptInvitation(u2, token)

                await simulateGameMovesBeforeResign(game.id, u1, u2)

                await games.resign(game.id, u2)

                // let it cool! (wait for counters update in background)
                await new Promise(r => setTimeout(r, 100))
    
                const desk = await provider.getActiveDesk(u1)
    
                expect(desk.wins).eq(2)

            })
    
        })

    })

})