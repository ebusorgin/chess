import 'mocha'

import { expect } from 'chai'
import { RecurringNotificationsFactory } from '../../../src/providers/factory/RecurringNotifications.factory'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { ProfileSettingsFactory } from '../../../src/providers/factory/ProfileSettings.factory'

describe('RecurringNotificationsFactory unit test', () => {

    const factory = new RecurringNotificationsFactory()

    const users = new UsersFactory(), settings = new ProfileSettingsFactory()

    let u1 : number

    before(async function(){

        await users.init()
        await settings.init()
        await factory.init()

        u1 = (await users.createUser()).id

        await settings.upsertSettings(u1, [{ name: 'timezone', value: '-60' }])

    })

    after(async function(){
        
        await factory.destroy()
        await settings.flushSettings(u1)
        await settings.destroy()
        await users.deleteUser(u1)
        await users.destroy()

    })

    it('Synchronize user recurring handlers: should succeed & populate entries for all available unique handlers', async () => {

        await factory.synchronizeUserRecurringHandlers(u1)

        const handlers = await factory.getUserRecurringHandlers(u1)

        expect(handlers.length).gte(0)

        handlers.map(h => {
            expect(h.last_run).gt(0)
        })

    })

    it('Pull recurring schedules for update: should succeed & return outdated schedules needing a refresh', async () => {

        let forUpdate = await factory.pullRecurringSchedulesForUpdate('daily_c2a', Date.now() - 7_200_000, Date.now(), u1 - 1, u1 + 1)

        expect(forUpdate.length).gte(0)

        forUpdate.map(h => {
            expect(h.last_run).gte(0)
        })

    })

    it('Pull recurring schedules for update: should succeed & return no outdated schedules needing a refresh', async () => {

        let forUpdate = await factory.pullRecurringSchedulesForUpdate('daily_c2a', Date.now() - 7_200_000, Date.now(), u1 - 1, u1 + 1)

        expect(forUpdate.length).eq(0)

    })



})