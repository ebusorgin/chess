import { AsyncLock } from './AsyncLock.module'
import { CacheConnectors } from './CacheConnectors.module'

export class CacheClient {

    constructor(){}

    async connect(){
        //await this.client.connect()
    }

    async disconnect(reconnect: boolean){
        //this.client.disconnect(reconnect)
    }

    async close() {
        //this.client.disconnect()
    }

    async get<ReturnType extends any>(key: string) : Promise<ReturnType | undefined>{

        const result = await CacheConnectors.acquire().get(key)
        return result ? JSON.parse(result) as ReturnType : undefined

    }

    async set<DataType extends any>(key: string, value: DataType, ttl?: number) {

        const serialized = JSON.stringify(value)

        await (ttl ? CacheConnectors.acquire().set(key, serialized, 'EX', ttl) : CacheConnectors.acquire().set(key, serialized))
        
    }

    async setnx<DataType extends any>(key: string, value: DataType, ttl?: number) {

        const serialized = JSON.stringify(value)

        return await (ttl ? CacheConnectors.acquire().set(key, serialized, 'EX' , ttl, 'NX') : CacheConnectors.acquire().set(key, serialized, 'NX'))

    }

    async del(key: string) {

        await CacheConnectors.acquire().del(key)

    }

    async lpush<DataType extends any>(key: string, values: DataType[], ttl?: number) {

        await CacheConnectors.acquire().lpush(key, ...values.map($ => JSON.stringify($)))
        if(ttl) await CacheConnectors.acquire().expire(key, ttl)

    }

    async rpush<DataType extends any>(key: string, values: DataType[], ttl?: number) {

        if(values.length) await CacheConnectors.acquire().rpush(key, ...values.map($ => JSON.stringify($)))
        if(ttl) await CacheConnectors.acquire().expire(key, ttl)

    }

    async llen(key: string) { return await CacheConnectors.acquire().llen(key) }

    async lrange<DataType extends any>(key: string, offset: number, max: number = -1){

        const items = await CacheConnectors.acquire().lrange(key, offset, max)
        return items.map($ => JSON.parse($)) as DataType[]

    }

    async lpop<DataType extends any>(key: string, max: number = -1){

        const items = await CacheConnectors.acquire().lpop(key, max)
        return (!items ? [] : items.map($ => JSON.parse($))) as DataType[]

    }

    async mget<DataType extends any>(keys: string[]) {

        const items = await CacheConnectors.acquire().mget(keys)
        return items
            .map($ => JSON.parse($ ? $ : 'null') as DataType | null)
            .filter($ => $ !== null) as DataType[]

    }

    async mdel(keys: string[]) {

        return await CacheConnectors.acquire().del(...keys)

    }

    async lrem<DataType extends string | number>(list_key: string, values: DataType[], countPerValue: number = 0) {

        return await Promise.all(
            values.map(value => CacheConnectors.acquire().lrem(list_key, countPerValue, JSON.stringify(value)))
        )

    }

    async publish<DataType extends any>(channel: string, message: DataType) {

        await CacheConnectors.acquire().publish(channel, JSON.stringify(message))

    }

    async subscribe<MessageDataType extends any>(channel: string, callback: (message: MessageDataType) => void) {

        const client = CacheConnectors.acquireSubscriber(),
            listener = (sub: string, message: string) => {

                if(sub != channel) return;
    
                const parsed : MessageDataType = JSON.parse(message)
    
                callback(parsed)
    
            }

        client.addListener('message', listener)
        await client.subscribe(channel)

        return {
            cancel: () => {
                client.removeListener('message', listener)
                client.unsubscribe(channel)
            }
        }

    }

}