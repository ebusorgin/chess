import 'mocha'
import { expect } from 'chai'
import { UserReportsFactory } from '../../../src/providers/factory/UserReports.factory'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('UserReportsFactory unit testing', () => {

    const factory = new UserReportsFactory()

    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        await factory.init()

    })

    after(async function(){

        await factory.destroy()
        await users.destroy()

    })

    it('List current reports: should return empty list', async function(){

        const list = await factory.listReports(100)

        expect(list.length).eq(0)

    })
    it('Create report by a user: should succeed', async function(){

        const report = await factory.createReport(
            u1, 'user', u2, 'avatar', 'nsfw!!!'
        )

        expect(report).not.undefined
        expect(report.from).eq(u1)
        expect(report.iat).gte(0).and.lte(Date.now())
        expect(report.message).eq('nsfw!!!')
        expect(report.subject).eq('user')
        expect(report.subject_id).eq(u2)
        expect(report.type).eq('avatar')

    })

    it('List all reports available: should include previously added entry', async function(){

        const list = await factory.listReports(100)
        expect(list.length).eq(1)

        const report = list[0]

        expect(report).not.undefined
        expect(report.from).eq(u1)
        expect(report.iat).gte(0).and.lte(Date.now())
        expect(report.message).eq('nsfw!!!')
        expect(report.subject).eq('user')
        expect(report.subject_id).eq(u2)
        expect(report.type).eq('avatar')

    })
    it('List reports sent by specific user: should succeed & include previously added entry', async function(){

        const list = await factory.listUserReports(u1, 100)
        expect(list.length).eq(1)

        const report = list[0]

        expect(report).not.undefined
        expect(report.from).eq(u1)
        expect(report.iat).gte(0).and.lte(Date.now())
        expect(report.message).eq('nsfw!!!')
        expect(report.subject).eq('user')
        expect(report.subject_id).eq(u2)
        expect(report.type).eq('avatar')

    })

    it('List reports made by another user: should return empty list', async function(){

        const list = await factory.listUserReports(u2, 100)
        expect(list.length).eq(0)

    })

})