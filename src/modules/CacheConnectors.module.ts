import Redis from 'ioredis'

const   host = process.env.CACHE_HOST!,
        port = +process.env.CACHE_PORT!,
        url = `redis://${host}:${port}`

const POOL_SIZE_MAX = 20 // N duplex + N subscribers, so actually multiplied by 2

/**
 * Cache connector. Can dispatch a sinle global connection reference or one from rotated connection pool
 */
export class CacheConnectors {

    private static pool: Redis[] = []
    private static idx = 0

    public static acquire() {

        if(CacheConnectors.idx >= POOL_SIZE_MAX) CacheConnectors.idx = 0
        else if(CacheConnectors.pool.length < POOL_SIZE_MAX)
            CacheConnectors.pool.push(new Redis(url))
        return CacheConnectors.pool[CacheConnectors.idx++]

    }

    private static subPool: Redis[] = []
    private static subIdx = 0

    public static acquireSubscriber() {
        if(CacheConnectors.subIdx >= POOL_SIZE_MAX) CacheConnectors.subIdx = 0
        else if(CacheConnectors.subPool.length < POOL_SIZE_MAX)
            CacheConnectors.subPool.push(new Redis(url))
        return CacheConnectors.subPool[CacheConnectors.subIdx++]
    }

    public static async shutdownAll(){

        await Promise.all(
            [...CacheConnectors.pool, ...CacheConnectors.subPool]
            .map(client => client.disconnect(false))
        )
        CacheConnectors.pool = []
        CacheConnectors.idx = 0

    }

    static populate(){
        for(let i = this.idx; i < POOL_SIZE_MAX; i++)
            CacheConnectors.pool.push(new Redis(url))
        for(let i = this.subIdx; i < POOL_SIZE_MAX; i++)
            CacheConnectors.subPool.push(new Redis(url))
    }

}

CacheConnectors.populate()