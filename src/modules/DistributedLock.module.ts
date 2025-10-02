import { Mutex } from 'redis-semaphore'
import { CacheConnectors } from './CacheConnectors.module'

const DEFAULT_LOCK_DURATION = 60_000; // 1min

export type DLMLockType = Mutex[]

/**
 * Distributed locks manager for scalable application
 */
export abstract class DLM {


    public static async acquire(resourceIds: string[], duration: number = DEFAULT_LOCK_DURATION): Promise<DLMLockType> {

        const mutexes = resourceIds.map(id => 
            new Mutex(CacheConnectors.acquire(), id, {
                acquireTimeout: duration,
                retryInterval: 100
            })
        )

        return await Promise.all(mutexes.map(async mutex => {
            await mutex.acquire()
            return mutex
        }))

    }

    public static async release(lock: DLMLockType){
        
        return await Promise.all(lock.map(async mutex => {
            await mutex.release()
        }))

    }

}