import 'mocha'
import { expect } from 'chai'
import { AchievementsFactory } from '../../../src/providers/factory/Achievements.factory'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('AchievementsFactory unit tests', () => {

    const factory = new AchievementsFactory()
    const users = new UsersFactory()

    let userId: number

    before(async function(){

        await factory.init()

        await users.init()

        userId = (await users.createUser()).id

    })

    after(async function(){

        await users.deleteUser(userId!)
        
        await factory.destroy()

        await users.destroy()

    })

    it('Get achievements list of new user: should list all available awards containing empty progress', async function(){

        const awards = await factory.getAchievements(userId)

        expect(awards.length).eq(factory.getConfig().length)

        for(let award of awards) {
            expect(award.userId).eq(userId)
            expect(award.value).eq(0)
            expect(award.goal).above(0)
        }

    })

    it('Update achievement progress with dedicated handler: should succeed', async function(){

        await factory.updateAchievementProgress({ userId, type: 'set', handler: 'ai_0', progress: 1 })

        const awards = await factory.getAchievements(userId)

        expect(awards.length).eq(factory.getConfig().length)

        const updated = awards.find(a => a.achievement_id == factory.getConfig().find(c => c.handler == 'ai_0')!.id)!

        expect(updated).not.undefined
        expect(updated.goal).eq(updated.value).eq(1)
        expect(updated.unlocked).eq(true)

    })

    it('Update achievement progress for multiple entries with same handler: should succeed', async function(){

        const award_ids = factory.getConfig().filter(c => c.handler == 'online_wins').map(c => c.id)

        const result = await factory.updateAchievementProgress({
            userId, type: 'add', handler: 'online_wins', progress: 1
        })

        expect(result.length).eq(award_ids.length)

        const awards = await factory.getAchievements(userId)

        expect(awards.length).eq(factory.getConfig().length)

        const updated = awards.filter(a =>
            award_ids.indexOf(a.achievement_id) != -1
        )

        expect(updated.length).eq(award_ids.length)

        for(let entry of updated) {
            expect(entry.value).eq(1)
            expect(entry.goal).gte(entry.value)
            expect(entry.unlocked).eq(entry.goal == entry.value ? true : false)
        }

    })

    

})