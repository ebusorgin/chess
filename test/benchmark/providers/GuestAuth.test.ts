import 'mocha'
import v8 from 'v8'
import { memoryTracingBreakpoint, startMemoryTracing } from '../helpers/Memory.helpers'
import { execSimultaneous, showMeasureContextReport } from '../helpers/MeasureContext'
import { GuestAuthenticationProvider } from '../../../src/providers/auth/GuestAuthentication.provider'
import { cpuProfileDump, startCPUProfiler } from '../helpers/CPUProfiler'
import { breakMicrotaskTracing, runMicrotaskTracing, showMicrotaskTraceReport } from '../helpers/MicrotaskTracking'

describe('GuestAuthProvider benchmarking', () => {

    const auth = new GuestAuthenticationProvider()

    let mem: v8.HeapInfo

    before(async function(){

        await auth.onApplicationBootstrap()

    })

    after(async function(){

        await auth.onApplicationShutdown()

    })

    it('Authenticate 10,000 guest users (parallelism: 100)', async function(){

        this.timeout(0)

        mem = await startMemoryTracing()
        await startCPUProfiler()
        runMicrotaskTracing()

        const report = await execSimultaneous('guestauth-1', async() => {

            for(let i = 0; i < 100; i++)
                await auth.guestAuth()

        }, 100)

        const micro = breakMicrotaskTracing()

        console.log(showMeasureContextReport(report))
        console.log(showMicrotaskTraceReport(micro))
        memoryTracingBreakpoint(mem)
        await cpuProfileDump('guestauth')

    })

})