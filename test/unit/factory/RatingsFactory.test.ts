import 'mocha'
import { expect } from 'chai'
import { RatingsFactory } from '../../../src/providers/factory/Ratings.factory'
import { ProfilesFactory } from '../../../src/providers/factory/Profiles.factory'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('RatingsFactory unit testing', () => {

    const users = new UsersFactory(),
        profiles = new ProfilesFactory()
        
    let u1Id: number, u2Id: number

    const factory = new RatingsFactory()

    before(async function(){

        await users.init()

        const u1 = await users.createUser()
        u1Id = u1.id

        const u2 = await users.createUser()
        u2Id = u2.id

        await factory.init()
        await factory.flushEntries(u1Id)
        await factory.flushEntries(u2Id)

        await profiles.init()
        
        //warmup profile entries
        await profiles.getUserProfile(u1Id)
        await profiles.getUserProfile(u2Id)

        //update country
        await profiles.editProfile(u1Id, { country: 'US' })
        await profiles.editProfile(u2Id, { country: 'US' })

    })

    after(async function(){

        u1Id && await factory.flushEntries(u1Id)
        u2Id && await factory.flushEntries(u2Id)

        await profiles.deleteProfile(u1Id)
        await profiles.deleteProfile(u2Id)

        await users.deleteUser(u1Id)
        await users.deleteUser(u2Id)

        await profiles.destroy()
        await users.destroy()
        await factory.destroy()

    })

    it('Get initial position from empty table: should be 1', async function(){

        const pos = await factory.getPosition(u1Id, 'lesson')
        expect(pos.position).eq(1)

    })

    it('Upsert rating entry: should succeed', async function(){

        const [entry] = await factory.updateRatingEntry(u1Id, 'lesson', 3)
        expect(entry).not.undefined
        expect(entry.userId).eq(u1Id)
        expect(entry.mode).eq('lesson')
        expect(entry.value).eq(3)

    })

    it('Deduct rating from existing entry: should succeed', async function(){

        const [entry] = await factory.updateRatingEntry(u1Id, 'lesson', -2)
        expect(entry).not.undefined
        expect(entry.userId).eq(u1Id)
        expect(entry.mode).eq('lesson')
        expect(entry.value).eq(1)

    })

    it('Get position as single player in table: shouuld still be 1', async function(){

        const pos = await factory.getPosition(u1Id, 'lesson')
        expect(pos.position).eq(1)

    })

    it('Add more players to rating scores: should update positions', async function(){

        const [entry] = await factory.updateRatingEntry(u2Id, 'lesson', 5)
        expect(entry.userId).eq(u2Id)
        expect(entry.mode).eq('lesson')
        expect(entry.value).eq(5)

        const pos1 = await factory.getPosition(u2Id, 'lesson'),
            pos2 = await factory.getPosition(u1Id, 'lesson')

        expect(pos1.position).eq(1)
        expect(pos2.position).eq(2)

    })

    it('Get full board: should contain both previously added entries', async function(){

        const board = await factory.getBoard('lesson', 10)

        expect(board.length).eq(2)
        expect(board[0].userId).eq(u2Id)
        expect(board[0].value).eq(5)
        expect(board[1].userId).eq(u1Id)
        expect(board[1].value).eq(1)

    })

    it('Get composite board with ratings of all game types: should succeed & match values', async function(){

        const board = await factory.getCompositeBoard(10)
        expect(board.length).eq(2)
        expect(board[0].userId).eq(u2Id)
        expect(board[0].value).eq(5)
        expect(board[1].userId).eq(u1Id)
        expect(board[1].value).eq(1)
        
    })

    it('Add rating entry of another game type to one of users: should produce diferent composite board', async function(){

        await factory.updateRatingEntry(u1Id, 'ai', 2)

        const board = await factory.getCompositeBoard(10)
        expect(board.length).eq(2)
        expect(board[0].userId).eq(u2Id)
        expect(board[0].value).eq(5)
        expect(board[1].userId).eq(u1Id)
        expect(board[1].value).eq(3)

    })

    it('Get composite board within time frame: should produce result from stat records', async function(){

        const board = await factory.getTimedBoard(Date.now(), 10)
        expect(board.length).eq(2)
        expect(board[0].userId).eq(u2Id)
        expect(board[0].value).eq(5)
        expect(board[1].userId).eq(u1Id)
        expect(board[1].value).eq(3)
        
    })

    it('Update both players country & get country board: should list both players', async function() {

        const board = await factory.getCountryBoard('US', 10)

        expect(board.length).eq(2)
        expect(board[0].userId).eq(u2Id)
        expect(board[0].value).eq(5)
        expect(board[1].userId).eq(u1Id)
        expect(board[1].value).eq(3)

    })

    it('Get composite stat entries for current period: should all exist', async function(){

        for(let [userId, rating] of [[u1Id,3], [u2Id,5]]){

            const entries = await factory.getCompositeStatEntriesFromPeriod(userId, Date.now())
            expect(entries.length).eq(1)
            expect(entries[0].value).eq(rating)
            expect(entries[0].period).above(0)

        }

    })

    it('Get composite positions for global leaderboard', async function(){

        const posu1Id = await factory.getPositionComposite(u1Id)
        expect(posu1Id.position).eq(2)
        expect(posu1Id.entry.value).eq(3)

        const pos2 = await factory.getPositionComposite(u2Id)
        expect(pos2.position).eq(1)
        expect(pos2.entry.value).eq(5)

    })

    it('Get leaderboard positions of current time period', async function(){

        const pos1 = await factory.getPositionTimed(u1Id, Date.now())
        expect(pos1.position).eq(2)
        expect(pos1.entry.value).eq(3)

        const pos2 = await factory.getPositionTimed(u2Id, Date.now())
        expect(pos2.position).eq(1)
        expect(pos2.entry.value).eq(5)

    })

    it('Get leaderboard positions for country leaderboard', async function(){

        const pos1 = await factory.getPositionCompositeCountry(u1Id)
        expect(pos1.position).eq(2)
        expect(pos1.entry.value).eq(3)

        const pos2 = await factory.getPositionCompositeCountry(u2Id)
        expect(pos2.position).eq(1)
        expect(pos2.entry.value).eq(5)

    })

    it('Get total ratings for set of user IDs: should succeed & list all users ratings requested', async function(){

        const ratings = await factory.getUsersTotalRatings([u1Id, u2Id])

        expect(ratings.length).eq(2)

        const u1r = ratings.find(r => r.userId == u1Id)!,
            u2r = ratings.find(r => r.userId == u2Id)!

        expect(u1r).not.undefined
        expect(u1r.rating).eq(3)

        expect(u2r).not.undefined
        expect(u2r.rating).eq(5)

    })

    it('Get total rating of a user: should match accumulated through test', async function(){

        const total = await factory.getTotalRating(u1Id)
        expect(total).eq(3)

    })

    it('Flush all entries for both users: should succeed & return empty board', async function(){

        await factory.flushEntries(u1Id)
        await factory.flushEntries(u2Id)

        const board = await factory.getBoard('lesson', 10)
        expect(board.length).eq(0)

    })

    it('Update rating entries for different periods: should produce multiple rating stat records', async function(){

        await factory.updateRatingEntry(u1Id, 'lesson', 3)
        await factory.updateRatingEntry(u1Id, 'lesson', 4)
        await factory.updateRatingEntry(u1Id, 'lesson', 3, Date.now() - 86_400_000) // yesterday

        const entries = await factory.getCompositeStatEntriesFromPeriod(u1Id, 0)
        expect(entries.length).eq(2)

    })

    it('Negative total rating value assignment: should limit actual shift so that rating value doesnt go below zero', async function(){

        await factory.flushEntries(u1Id)

        await factory.updateRatingEntry(u1Id, 'lesson', 3)
        const [entry, actual] = await factory.updateRatingEntry(u1Id, 'lesson', -15)

        expect(entry.value).eq(0)
        expect(actual).eq(-3)

    })

})