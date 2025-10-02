import {GameDrawHandlersProvider} from "../../../src/providers/GameDrawHandlers.provider";

process.argv.push('name=test')

import 'mocha'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'
import { PrivateGameHandlersProvider } from '../../../src/providers/PrivateGames.provider'
import { GameFlowHandlersProvider } from '../../../src/providers/GameFlowHandlers.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { expect } from 'chai'
import { ScheduledTasksManager } from '../../../src/providers/misc/ScheduledTasks.provider'
import { GameClockHandlersProvider } from '../../../src/providers/GameClockHandlers.provider'
import { AccessSettingsViolationError } from '../../../src/types/errors/Access.errors'
import { FriendshipsFactory } from '../../../src/providers/factory/Friendships.factory'
import {CacheQueueStorageAdapter} from "../../../src/modules/events/adapters/Cache.QueueStorageAdapter";

describe('PrivateGamesProvider integration tests', () => {

    const draws = new GameDrawHandlersProvider()

    const games = new GameFlowHandlersProvider()
    const profiles = new ProfileDataProvider()
    const stm = new ScheduledTasksManager()
    const clocks = new GameClockHandlersProvider(games, stm)
    const pg = new PrivateGameHandlersProvider(games, clocks, profiles)
    const queueAdapter = new CacheQueueStorageAdapter(true)

    const users = new UsersFactory()

    let u1: number, u2: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id

        await games.onApplicationBootstrap()
        await clocks.onApplicationBootstrap()
        await profiles.onApplicationBootstrap()
        await pg.onApplicationBootstrap()
        await draws.onApplicationBootstrap()

    })

    after(async function(){

        await games.onApplicationShutdown()
        await profiles.onApplicationShutdown()
        await pg.onApplicationShutdown()
        await draws.onApplicationShutdown()
        await clocks.onApplicationShutdown()
        await users.destroy()

    })

    describe('Sending invites', () => {

        let u1: number, u2: number, gameId: number

        before(async function(){

            const user1 = await users.createUser(),
                user2 = await users.createUser()

            u1 = user1.id
            u2 = user2.id

        })

        let inviteToken: string

        it('Send game invitation: should be delivered as game_invite event to receiver', async function(){

            const { token } = await pg.sendInvitation(u1, u2, 'w')
            
            inviteToken = token

        })

        it('Accept game invitation received as game_invite event: should succeed', async function(){

            if(!inviteToken) return this.skip()

            const game = await pg.acceptInvitation(u2, inviteToken)
            expect(game).not.undefined

            gameId = game.id

            const players = await games.getAllPlayers(gameId)

            expect(players.length).eq(2)
            for(let userId of [u1, u2])
                expect(players.find(p => p.userId == userId)).not.undefined

            await games.resign(game.id, u1)

        })

        describe('Invite access restrictions', () => {

            const friends = new FriendshipsFactory()

            before(async function(){
                await friends.init()
            })

            after(async function(){
                await friends.destroy()
            })

            it('Restrict inbound allowChallenges policy to "never": should not allow further invites from anyone', async function(){

                await profiles.editProfileSettings(u2, [{
                    name: 'allowChallenges',
                    value: 'never'
                }])

                try {
                    await pg.sendInvitation(u1, u2, 'w')
                } catch(ex) {
                    console.log((ex as Error).message)
                    expect(ex instanceof AccessSettingsViolationError).eq(true)
                }

            })

            it('Restrict inbound allowChallenges policy to "friends" should not allow further invites from non-friend players', async function(){

                await profiles.editProfileSettings(u2, [{
                    name: 'allowChallenges',
                    value: 'friends'
                }])

                try {
                    await pg.sendInvitation(u1, u2, 'w')
                } catch(ex) {
                    console.log((ex as Error).message)
                    expect(ex instanceof AccessSettingsViolationError).eq(true)
                }

                await friends.sendRequest(u1, u2)
                await friends.approveRequest(u2, u1)

                const result = await pg.sendInvitation(u1, u2, 'w')

                expect(result).not.undefined

            })
            it('Mutual invitation should immediately create a game and return gameId', async function () {

                const uA = (await users.createUser()).id
                const uB = (await users.createUser()).id

                const first = await pg.sendInvitation(uA, uB, 'w')
                expect(first.isMutual).to.eq(false)
                expect(first.gameId).to.eq(0)

                const second = await pg.sendInvitation(uB, uA, 'b')
                expect(second.isMutual).to.eq(true)
                expect(second.gameId).to.be.a('number').and.satisfy((n: number) => n > 0)


                const players = await games.getAllPlayers(second.gameId)
                const playerIds = players.map(p => p.userId)
                expect(playerIds).to.include.members([uA, uB])

                await games.resign(second.gameId, uA)
            })


        })

    })

})