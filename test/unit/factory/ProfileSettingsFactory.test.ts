import 'mocha'
import { expect } from 'chai'
import { ProfileSettingsFactory } from '../../../src/providers/factory/ProfileSettings.factory'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('ProfileSettingsFactory unit tests', () => {

    const factory = new ProfileSettingsFactory()

    const users = new UsersFactory()

    let u1: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id

        await factory.init()

    })

    after(async function(){

        await factory.flushSettings(u1)
        await factory.destroy()

        await users.destroy()

    })

    it('Get profile settings: shoul return empty list', async function(){

        const list = await factory.getAll(u1)
        expect(list.length).eq(0)

    })

    it('Add one more setting: should succeed', async function(){

        const result = await factory.upsertSettings(u1, [
            { name: 'foo', value: 'bar' }
        ])

        expect(result.length).eq(1)
        expect(result[0].name).eq('foo')
        expect(result[0].value).eq('bar')

    })

    it('Get settings: should succeed and return one item', async function(){

        const result = await factory.getAll(u1)
        expect(result.length).eq(1)
        expect(result[0].name).eq('foo')
        expect(result[0].value).eq('bar')
        expect(result[0]['userId']).undefined

    })

    it('Add two more distinct settings & query again: should succeed & return list of 3 items', async function(){

        const result = await factory.upsertSettings(u1, [
            { name: 'foo2', value: '0' },
            { name: 'foo3', value: '' }
        ])

        expect(result.length).eq(2)
        const foo2 = result.find(s => s.name == 'foo2')!
        expect(foo2).not.undefined
        expect(foo2.value).eq('0')

        const foo3 = result.find(s => s.name == 'foo3')!
        expect(foo3).not.undefined
        expect(foo3.value).eq('')
        
    })

    it('Modify settings of previously inserted type: should succeed & not produce duplicates', async function(){

        await factory.upsertSettings(u1, [
            { name: 'foo', value: 'bar2' }
        ])

        const result = await factory.getAll(u1)
        expect(result.length).eq(3)
        const foo = result.find(s => s.name == 'foo')!
        expect(foo).not.undefined
        expect(foo.value).eq('bar2')

    })

    it('Remove a set of settings: should succeed', async function(){

        await factory.removeSettings(u1, ['foo2', 'foo3'])

        const result = await factory.getAll(u1)
        expect(result.length).eq(1)
        expect(result[0].name).eq('foo')
        expect(result[0].value).eq('bar2')

    })

})