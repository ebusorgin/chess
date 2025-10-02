import 'mocha'
import { expect } from 'chai'
import { CacheConnectors } from '../../../src/modules/CacheConnectors.module'

describe('CacheConnectorsPool integration testing', () => {

    it('Acquire cache connection: should succeed & add to pool', () => {

        const client = CacheConnectors.acquire()
        expect(client).not.undefined
        expect(CacheConnectors['idx']).above(0)
        expect(CacheConnectors['pool'].length).above(0)

    })

    it('Access cache resources: should all succeed', async function(){

        await CacheConnectors.acquire()
            .set('testkey', 'testvalue')

        const result = await CacheConnectors.acquire()
            .get('testkey')

        expect(result).eq('testvalue')

        await CacheConnectors.acquire()
            .del('testkey')

        expect(await CacheConnectors.acquire().get('testkey')).null

    })

})