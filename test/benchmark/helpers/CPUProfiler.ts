
import { existsSync, mkdirSync, writeFileSync } from 'fs'
import Inspector from 'inspector-api'
import path from 'path'
const inspector = new Inspector()

export const startCPUProfiler = async () => {

    await inspector.profiler.enable()
    await inspector.profiler.start()

}

export const cpuProfileDump = async (name: string) => {

    const dumpsPath = path.join(
        process.cwd(), 'log', 'benchmark'
    )

    if(!existsSync(dumpsPath)) mkdirSync(dumpsPath, { recursive: true })

    console.log('Collecting CPU profile:', name)

    const profile : { nodes: [ { hitCount: number }] } = await inspector.profiler.stop()

    profile.nodes = profile.nodes.sort((n1, n2) => n1.hitCount < n2.hitCount ? 1 : -1)

    const filename = 'profiler-benchmark-'+name+'.cpuprofile'

    writeFileSync(
        path.join(dumpsPath, filename),
        JSON.stringify(
            profile
            , null, 2
        )
    )

    console.log('CPU profile saved as', filename)

}