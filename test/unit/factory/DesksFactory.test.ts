import 'mocha'
import { expect } from 'chai'
import { DesksFactory } from '../../../src/providers/factory/Desks.factory'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { DEFAULT_DESK_IDENTIFIER } from '../../../src/constants/Desk.constants'

describe('DesksFactory unit testing', () => {

    const users = new UsersFactory()
    const factory = new DesksFactory()

    let userId: number

    before(async function(){

        await users.init()
        await factory.init()

        userId = (await users.createUser()).id

    })

    after(async function(){

        await Promise.all([factory.destroy(), users.destroy()])

    })

    it('Get active desk while not selcted before: should return default desk', async function(){

        const desk = await factory.getActiveDesk(userId)
        expect(desk).not.undefined
        expect(desk.active).eq(true)
        expect(desk.desk_id).eq(DEFAULT_DESK_IDENTIFIER)
        expect(desk.userId).eq(userId)
        expect(desk.wins).eq(0)

    })

    it('Switch to another desk: should succeed & update current active desk', async function(){

        await factory.setActiveDesk(userId, 'marble_wood')

        const desk = await factory.getActiveDesk(userId)
        expect(desk).not.undefined
        expect(desk.active).eq(true)
        expect(desk.desk_id).eq('marble_wood')
        expect(desk.userId).eq(userId)
        expect(desk.wins).eq(0)

    })

    it('Update wins counter for current active desk: should succeed & apply increment to current active desk', async function(){

        await factory.updateCurrentDeskWinsCounter(userId, 1)

        const desk = await factory.getActiveDesk(userId)
        expect(desk).not.undefined
        expect(desk.active).eq(true)
        expect(desk.desk_id).eq('marble_wood')
        expect(desk.userId).eq(userId)
        expect(desk.wins).eq(1)

    })

    it('Switch back to default desk: should not inherit desk wins counter update from previously active desk', async function(){

        await factory.setActiveDesk(userId, DEFAULT_DESK_IDENTIFIER)

        const desk = await factory.getActiveDesk(userId)
        expect(desk).not.undefined
        expect(desk.active).eq(true)
        expect(desk.desk_id).eq(DEFAULT_DESK_IDENTIFIER)
        expect(desk.userId).eq(userId)
        expect(desk.wins).eq(0)

    })

    it('List user desks: should only contain one active desk', async function(){

        const desks = await factory.listUserDesks(userId)
        expect(desks.length).eq(2)
        expect(desks.filter(d => d.active).length).eq(1)

    })

})