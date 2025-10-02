process.argv.push('name=test')

import 'mocha'
import v8 from 'v8'
import { GameFlowHandlersProvider } from '../../../src/providers/GameFlowHandlers.provider'
import { PrivateGameHandlersProvider } from '../../../src/providers/PrivateGames.provider'
import { memoryTracingBreakpoint, startMemoryTracing } from '../helpers/Memory.helpers'
import { cpuProfileDump, startCPUProfiler } from '../helpers/CPUProfiler'
import { breakMicrotaskTracing, runMicrotaskTracing, showMicrotaskTraceReport } from '../helpers/MicrotaskTracking'
import { execSimultaneous, showMeasureContextReport } from '../helpers/MeasureContext'
import { collectCacheMemoryUsageDelta, collectCacheMemSnapshot, startCacheMemoryTracking } from '../helpers/CacheMemoryTracking'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { DbUser } from '../../../src/model/db/User.dbmodel'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'
import { ScheduledTasksManager } from '../../../src/providers/misc/ScheduledTasks.provider'
import { GameClockHandlersProvider } from '../../../src/providers/GameClockHandlers.provider'

describe('GameFlowHandlersProvider benchmarking', () => {

    const games = new GameFlowHandlersProvider(),
        stm = new ScheduledTasksManager(),
        clocks = new GameClockHandlersProvider(games, stm),
        profiles = new ProfileDataProvider()

    let mem: v8.HeapInfo

    before(async function(){

        await games.onApplicationBootstrap()
        await clocks.onApplicationBootstrap()
        await profiles.onApplicationBootstrap()
        
    })

    after(async function(){

        await games.onApplicationShutdown()
        await profiles.onApplicationBootstrap()
        await clocks.onApplicationShutdown()

    })

    describe('Private games flow', () => {

        const pg = new PrivateGameHandlersProvider(games, clocks, profiles),
            users = new UsersFactory()

        let p1: DbUser, p2: DbUser

        before(async function(){
            await users.init()
            p1 = await users.createUser()
            p2 = await users.createUser()
            await pg.onApplicationBootstrap()
        })

        after(async function(){
            await pg.onApplicationShutdown()
            await users.destroy()
        })

        let gamesCreated: number[] = []

        it('Create private game 10,000 times (parallelism: 100)', async function(){

            this.timeout(0)

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-create-game-private', async() => {

                for(let i = 0; i < 100; i++){
                    const { id } = await games.createGame('private')
                    gamesCreated.push(id)
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-create-game-private')

        })

        it('Get each created game by ID (parallelism: 100)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-get-game-private', async() => {

                while(gameidx < gamesCreated.length) {
                    const gameId = gamesCreated[gameidx++]
                    await games.getGame(gameId)
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-get-game-private')

        })

        it('Join all created games (parallelism: 500)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-join-game-private', async() => {

                while(gameidx < gamesCreated.length) {
                    const gameId = gamesCreated[gameidx++]
                    await Promise.all([
                        games.joinGame(gameId, p1.id, 'w'),
                        games.joinGame(gameId, p2.id, 'b')
                    ])
                }

            }, 500)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-join-game-private')

        })

        it('Get all players of each game (parallelism: 100)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-getpogs-private', async() => {

                while(gameidx < gamesCreated.length) {
                    const gameId = gamesCreated[gameidx++]
                    await games.getAllPlayers(gameId)
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-getpogs-private')

        })

        it('Make few moves in each game (parallelism: 1,000)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-move-private', async() => {

                while(gameidx < gamesCreated.length) {
                    const gameId = gamesCreated[gameidx++]
                    try {
                        await games.makeMove(p1.id, gameId, 'e2e4')
                        await games.makeMove(p2.id, gameId, 'e7e5')
                        await games.makeMove(p1.id, gameId, 'd2d4')
                        await games.makeMove(p2.id, gameId, 'd7d5')
                        await games.makeMove(p1.id, gameId, 'd4e5')
                    } catch(ex){
                        console.error((ex as Error).message)
                    }
                }

            }, 1000)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-move-private')

        })

        it('Get board of each game (parallelism: 500)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-board-private', async() => {

                while(gameidx < gamesCreated.length) {
                    const gameId = gamesCreated[gameidx++]
                    await games.getBoard(gameId)
                }

            }, 500)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-board-private')

        })

        it('Get random player playsides for each game (parallelism: 500)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-playsides-private', async() => {

                while(gameidx < gamesCreated.length) {
                    const gameId = gamesCreated[gameidx++]
                    await games.getPlaySide(gameId, Math.random() < 0.5 ? p1.id : p2.id)
                }

            }, 500)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-playsides-private')

        })

        it('Get random player by position for each game (parallelism: 500)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-gamepos-private', async() => {

                while(gameidx < gamesCreated.length) {
                    const gameId = gamesCreated[gameidx++]
                    await games.getPlayerByPosition(gameId, Math.random() < 0.5 ? 'w' : 'b')
                }

            }, 500)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-gamepos-private')

        })

        it('Get game status for each game (parallelism: 500)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-gamestatus-private', async() => {

                while(gameidx < gamesCreated.length) {
                    const gameId = gamesCreated[gameidx++]
                    await games.getGameStatus(gameId)
                }

            }, 500)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-gamestatus-private')

        })

        it('List active games of random players 10,000 times (parallelism: 500)', async function(){

            this.timeout(0)

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-listactivegames-private', async() => {

                for(let i = 0; i < 20; i++){
                    await games.listActiveGames(Math.random() < 0.5 ? p1.id : p2.id)
                }

            }, 500)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-listactivegames-private')

        })

        it('Resign from each game by one of players (parallelism: 100)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-resign-private', async() => {

                while(gameidx < gamesCreated.length) {
                    const gameId = gamesCreated[gameidx++]
                    try {
                        await games.resign(gameId, Math.random() < 0.5 ? p1.id : p2.id)
                    } catch(ex){
                        console.error((ex as Error).message)
                    }
                }

            }, 500)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-resign-private')

        })

        it('List finished games of random players 10,000 times (parallelism: 500)', async function(){

            this.timeout(0)

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-listfinishedgames-private', async() => {

                for(let i = 0; i < 20; i++){
                    await games.listFinishedGames(Math.random() < 0.5 ? p1.id : p2.id, 5, 0, false)
                }

            }, 500)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-listfinishedgames-private')

        })

        it('Count total finished games for random player 10,000 times (parallelism: 500)', async function(){

            this.timeout(0)

            mem = await startMemoryTracing()
            await startCPUProfiler()
            await startCacheMemoryTracking()
            runMicrotaskTracing()

            const report = await execSimultaneous('gf-countfinishedgames-private', async() => {

                for(let i = 0; i < 20; i++){
                    await games.getTotalFinishedGames(Math.random() < 0.5 ? p1.id : p2.id, false)
                    //TODO: test when withMoves = true
                }

            }, 500)

            const micro = breakMicrotaskTracing()

            console.log(showMeasureContextReport(report))
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)
            console.log(await collectCacheMemoryUsageDelta())
            await cpuProfileDump('gf-countfinishedgames-private')

        })

        it('Let it cool :D (collect cache mem usage after events distribution actually)', async function(){

            this.timeout(0)

            await new Promise(r => setTimeout(r, 5_000)) // 5 sec should be fine

            console.log(await collectCacheMemSnapshot())

        })

    })

})