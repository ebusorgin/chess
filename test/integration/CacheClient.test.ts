import 'mocha'
import { CacheClient } from '../../src/modules/CacheClient.module'
import { expect } from 'chai'

describe('CacheClient integration testing', () => {

    const client = new CacheClient()

    after(async function(){

        await client.close()

    })

    it('Connect cache client: should succeed', async function(){

        await client.connect()

    })

    it('Write few primitive values: should succeed', async function(){

        await client.set('bool', true, 60)
        await client.set('int', 1337, 60)
        await client.set('str', 'helloworld', 60)

    })

    it('Read all written values: should succeed & match initial data types', async function(){

        const bool = await client.get<boolean>('bool')
        expect(bool).eq(true)

        const int = await client.get<number>('int')
        expect(int).eq(1337)

        const str = await client.get<string>('str')
        expect(str).eq('helloworld')

    })

    it('Write arbitrary objects: should succeed', async function(){

        await client.set<{ foo: string, rec: { foo: string } }>('foobar', { foo: 'bar', rec: { foo: 'bar' } }, 60)

    })

    it('Read arbitrary objects: should succeed & match written data types recursively', async function(){

        const foobar = (await client.get<{ foo: string, rec: { foo: string } }>('foobar'))!

        expect(foobar).not.null.and.not.undefined

        expect(foobar.foo).eq('bar')
        expect(typeof(foobar.rec)).eq('object')

        expect(foobar.rec.foo).eq('bar')

    })

    it('Delete all initially written data: should not appear on next request', async function(){

        for(let key of ['bool', 'int', 'str', 'foobar']) {

            await client.del(key)
            const result = await client.get(key)
            expect(result).undefined

        }

    })

})