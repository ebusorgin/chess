import 'mocha'
import v8 from 'v8'
import { ChessGamesFactory } from '../../../../src/providers/factory/ChessGames.factory'
import { memoryTracingBreakpoint, startMemoryTracing } from '../../helpers/Memory.helpers'
import { cpuProfileDump, startCPUProfiler } from '../../helpers/CPUProfiler'
import { execSimultaneous, showMeasureContextReport } from '../../helpers/MeasureContext'
import { UsersFactory } from '../../../../src/providers/factory/Users.factory'
import { breakMicrotaskTracing, runMicrotaskTracing, showMicrotaskTraceReport } from '../../helpers/MicrotaskTracking'
import { DbUser } from '../../../../src/model/db/User.dbmodel'

describe('ChessGamesFactory benchmarking', () => {

    const games = new ChessGamesFactory()

    before(async function(){

        await games.init()

    })

    after(async function(){

        await games.destroy()

    })

    describe('Creating games & assigning players', () => {

        let mem: v8.HeapInfo

        const users = new UsersFactory()

        let p1: DbUser, p2: DbUser

        before(async function(){

            await users.init()
            p1 = await users.createUser()
            p2 = await users.createUser()

        })

        after(async function(){

            await users.destroy()

        })

        let createdGameIds: number[] = []

        it('Create 10,000 games (parallelism: 100)', async function(){

            this.timeout(0)

            mem = await startMemoryTracing()
            await startCPUProfiler()
            runMicrotaskTracing()

            const report = await execSimultaneous('create-games', async() => {

                for(let i = 0; i < 100; i++){

                    const { game } = await games.createGame('private')
                    createdGameIds.push(game.id)

                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log('** EXEC TIME')
            console.log(showMeasureContextReport(report))
            console.log('** MICROTASKS')
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)

            await cpuProfileDump('games-create')

        })

        it('Assign players to created games (parallelism: 100)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()

            runMicrotaskTracing()

            const report = await execSimultaneous('assign-players', async() => {

                while(gameidx < createdGameIds.length) {
                    const gameId = createdGameIds[gameidx++]
                    await Promise.all([
                        games.assignPlayer(p1.id, gameId, 'w'),
                        games.assignPlayer(p2.id, gameId, 'b')
                    ])
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log('** EXEC TIME')
            console.log(showMeasureContextReport(report))
            console.log('** MICROTASKS')
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)

            await cpuProfileDump('assign-players')

        })

        it('getPlayerPlayside (parallelism: 100)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()

            runMicrotaskTracing()

            const report = await execSimultaneous('get-playside', async () => {

                while(gameidx < createdGameIds.length) {
                    const gameId = createdGameIds[gameidx++]
                    await games.getPlayerPlayside(p1.id, gameId)
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log('** EXEC TIME')
            console.log(showMeasureContextReport(report))
            console.log('** MICROTASKS')
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)

            await cpuProfileDump('get-playside')

        })

        it('getPlayersOfGame (parallelism: 100)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()

            runMicrotaskTracing()

            const report = await execSimultaneous('get-players', async () => {

                while(gameidx < createdGameIds.length) {
                    const gameId = createdGameIds[gameidx++]
                    await games.getPlayersOfGame(gameId)
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log('** EXEC TIME')
            console.log(showMeasureContextReport(report))
            console.log('** MICROTASKS')
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)

            await cpuProfileDump('get-players')

        })

        it('getGameStatus (parallelism: 100)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()

            runMicrotaskTracing()

            const report = await execSimultaneous('game-status', async () => {

                while(gameidx < createdGameIds.length) {
                    const gameId = createdGameIds[gameidx++]
                    await games.getStatus(gameId)
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log('** EXEC TIME')
            console.log(showMeasureContextReport(report))
            console.log('** MICROTASKS')
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)

            await cpuProfileDump('game-status')

        })

        it('getById (parallelism: 100)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()

            runMicrotaskTracing()

            const report = await execSimultaneous('game-getbyid', async () => {

                while(gameidx < createdGameIds.length) {
                    const gameId = createdGameIds[gameidx++]
                    await games.getById(gameId)
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log('** EXEC TIME')
            console.log(showMeasureContextReport(report))
            console.log('** MICROTASKS')
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)

            await cpuProfileDump('game-getbyid')

        })

        it('getLastActiveGames 1,000 times (parallelism: 100)', async function(){

            this.timeout(0)

            mem = await startMemoryTracing()
            await startCPUProfiler()

            runMicrotaskTracing()

            const report = await execSimultaneous('list-active-games', async () => {

                for(let i = 0; i < 10; i++) {
                    await games.getLastActiveGames(Math.random() < 0.5 ? p1.id : p2.id)
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log('** EXEC TIME')
            console.log(showMeasureContextReport(report))
            console.log('** MICROTASKS')
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)

            await cpuProfileDump('list-active-games')

        })

        it('getLastFinishedGames 1,000 times (parallelism: 100)', async function(){

            this.timeout(0)

            mem = await startMemoryTracing()
            await startCPUProfiler()

            runMicrotaskTracing()

            const report = await execSimultaneous('list-finished-games', async () => {

                for(let i = 0; i < 10; i++) {
                    await games.getLastFinishedGames(Math.random() < 0.5 ? p1.id : p2.id, 5, 0, true)
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log('** EXEC TIME')
            console.log(showMeasureContextReport(report))
            console.log('** MICROTASKS')
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)

            await cpuProfileDump('list-finished-games')

        })

        it('resignPlayer & updateStatus (parallelism: 100)', async function(){

            this.timeout(0)

            let gameidx = 0

            mem = await startMemoryTracing()
            await startCPUProfiler()

            runMicrotaskTracing()

            const report = await execSimultaneous('game-resign', async () => {

                while(gameidx < createdGameIds.length) {
                    const gameId = createdGameIds[gameidx++],
                        resigned = Math.random() < 0.5 ? p1.id : p2.id,
                        winnerId = resigned == p1.id ? p2.id : p1.id

                    await Promise.all([
                        games.resignPlayer(resigned, gameId),
                        games.updateGameStatus(gameId, { finished: true, winnerId })
                    ])
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log('** EXEC TIME')
            console.log(showMeasureContextReport(report))
            console.log('** MICROTASKS')
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)

            await cpuProfileDump('game-resign')

        })

        it('getLastActiveGames 1,000 times after finish (parallelism: 100)', async function(){

            this.timeout(0)

            mem = await startMemoryTracing()
            await startCPUProfiler()

            runMicrotaskTracing()

            const report = await execSimultaneous('list-active-games-after-finish', async () => {

                for(let i = 0; i < 10; i++) {
                    await games.getLastActiveGames(Math.random() < 0.5 ? p1.id : p2.id)
                }

            }, 100)

            const micro = breakMicrotaskTracing()

            console.log('** EXEC TIME')
            console.log(showMeasureContextReport(report))
            console.log('** MICROTASKS')
            console.log(showMicrotaskTraceReport(micro))
            memoryTracingBreakpoint(mem)

            await cpuProfileDump('list-active-games-after-finished')

        })

    })

})