import {GameNotFoundError, NotGameParticipantError} from "../../../src/types/errors/GameAccessibility.errors";

process.argv.push('name=test')

import 'mocha'
import { expect } from 'chai'
import { GameFlowHandlersProvider } from '../../../src/providers/GameFlowHandlers.provider'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'
import { ScheduledTasksManager } from '../../../src/providers/misc/ScheduledTasks.provider'
import { GameClockHandlersProvider } from '../../../src/providers/GameClockHandlers.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import {GameDrawHandlersProvider} from "../../../src/providers/GameDrawHandlers.provider";
import {PrivateGameHandlersProvider} from "../../../src/providers/PrivateGames.provider";
import {consumeEventQueue} from "../helpers/EventConsumers";

describe('GameFlowHandlersProvider integration tests - Chess Draw Conditions', () => {
    const draws = new GameDrawHandlersProvider()

    const games = new GameFlowHandlersProvider()
    const profiles = new ProfileDataProvider()
    const stm = new ScheduledTasksManager()
    const clocks = new GameClockHandlersProvider(games, stm)
    const pg = new PrivateGameHandlersProvider(games, clocks, profiles)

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

    describe('Chess Draw Conditions', () => {
        it('Send draw request in a non existing game: should throw GameNotFoundError', async function(){

            try {
                await draws.issueDrawRequest(u1, 0)
                throw new Error('Impossible')
            } catch(ex) {
                expect(ex instanceof GameNotFoundError).true
            }

        })



        it('Send draw request in a non-participated game: should throw NotGameParticipantError', async function(){

            const game = await games.createGame('private')

            try {
                await draws.issueDrawRequest(u1, game.id)
                throw new Error('Impossible')
            } catch(ex) {
                expect(ex instanceof NotGameParticipantError).true
            }

        })

        it('Threefold repetition', async function(){

            const game = await games.createGame('private')
            await games.joinGame(game.id, u1, 'w')
            await games.joinGame(game.id, u2, 'b')

            await consumeEventQueue(u1, 100);
            await consumeEventQueue(u2, 100);

            const moves = [
                'g1f3', 'g8f6',
                'f3g1', 'f6g8',
                'g1f3', 'g8f6',
                'f3g1', 'f6g8',
            ]

            for(let move in moves) {

                await games.makeMove(+move % 2 ? u2 : u1, game.id, moves[move])

            }

            const [events1, events2] = await Promise.all([
                consumeEventQueue(u1, 100),
                consumeEventQueue(u2, 100)
            ]);

            const finishEvt = [...events1, ...events2].find(e => e.type === 'game_finished');
            expect(finishEvt).to.exist;
            expect(finishEvt!.data.result).to.equal('draw');
            expect(finishEvt!.data.reason).to.equal('auto_draw_repetition');

            const result = await games.getGameResult(u1, game.id)
            expect(result).eq('draw')

        })

    })

})
