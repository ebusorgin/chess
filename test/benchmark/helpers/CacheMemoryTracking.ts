import { CacheConnectors } from "../../../src/modules/CacheConnectors.module"

let mem : {[key: string]: number} = {}


export const collectCacheMemSnapshot = async() => {

    const conn = CacheConnectors.acquire()

    const response : string[] = (await conn.memory('STATS')) as string[],
        map : {[key: string]: number} = {}

    response.map((value, idx) => {
        if(idx % 2) {
            map[response[idx - 1]] = +value
        }
    })

    return map

}

export const startCacheMemoryTracking = async () => {
    mem = await collectCacheMemSnapshot()
}

export const collectCacheMemoryUsageDelta = async() => {
    const end = await collectCacheMemSnapshot()
    return Object.keys(end).map(key => {
        end[key] = end[key] - (mem[key] || 0)
        return end[key] ? `${key}: ${end[key]}` : undefined
    }).filter(e => !!e).join('\n')+'\n'
}