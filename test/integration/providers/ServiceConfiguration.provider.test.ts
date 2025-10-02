import 'mocha'

import { expect } from 'chai'
import { ServiceConfigurationProvider } from '../../../src/providers/Configuration.provider'
import { CacheClient } from '../../../src/modules/CacheClient.module'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('ServiceConfigurationProvider integration tests', () => {

    const provider = new ServiceConfigurationProvider()

    const cache = new CacheClient()

    before(async function(){

        await provider.onApplicationBootstrap()
        
    })

    after(async function(){

        await provider.onApplicationShutdown()

    })

    it('should modify environment variable', async () => {

        const key = 'TEST_KEY'

        await cache.publish('envconf', { key, value: 'test' })

        // wait for changes to apply
        await new Promise(r => setTimeout(r, 100))

        expect(process.env[key]).eq('test')

    })

    it('should persist known environment variable', async () => {

        const key = 'TEST_KEY'

        await cache.publish('envconf', { key, value: 'updated' })

        // wait for changes to apply
        await new Promise(r => setTimeout(r, 100))

        const envFile = readFileSync(join(process.cwd(), '.env')).toString()

        expect(envFile).contains(`${key}=updated`)

    })

    it('Update multiple known env vars at once: should not corrupt env file', async () => {

        const key1 = 'TEST_KEY', key2 = 'TEST_KEY2'

        await Promise.all([
            cache.publish('envconf', { key: key1, value: 'updated' }),
            cache.publish('envconf', { key: key2, value: 'updated' })
        ])

        // wait for changes to apply
        await new Promise(r => setTimeout(r, 100))

        console.log(readFileSync(join(process.cwd(), '.env')).toString())

    })
    
})