import {ChessGameFlow} from "../../../src/providers/hooks/GameFlow.hooks";

process.argv.push('name=test')

import 'mocha'
import { expect } from 'chai'
import { GameFlowHandlersProvider } from '../../../src/providers/GameFlowHandlers.provider'
import { EventQueueConsumer } from '../../../src/modules/events/EventQueueConsumer.module'
import { CacheQueueStorageAdapter } from '../../../src/modules/events/adapters/Cache.QueueStorageAdapter'
import { ChessGameCreatedEventType } from '../../../src/types/events/event_types/GameCreated.event'
import { PrivateGameHandlersProvider } from '../../../src/providers/PrivateGames.provider'
import { PlayerJoinedEventType } from '../../../src/types/events/event_types/PlayerJoined.event'
import { GameEvent } from '../../../src/types/events/GameEvent.types'
import { GameFinishedEventType } from '../../../src/types/events/event_types/GameFinished.event'
import { ProfileDataProvider } from '../../../src/providers/ProfileData.provider'
import { ScheduledTasksManager } from '../../../src/providers/misc/ScheduledTasks.provider'
import { GameClockHandlersProvider } from '../../../src/providers/GameClockHandlers.provider'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'
import { StartPositionFEN } from '../../../src/constants/Board.constants'
import {ChessAIGamesProvider} from "../../../src/providers/AIGames.provider";
import {AchievementsFactory} from "../../../src/providers/factory/Achievements.factory";
import {
    AchievementsProgressTrackingProvider
} from "../../../src/providers/Achievements.provider";
import {WrongMoveError} from "../../../src/types/errors/WrongMove.errors";

describe('GameFlowHandlersProvider integration tests', () => {

    const provider = new GameFlowHandlersProvider()

    const achievementsProgress = new AchievementsProgressTrackingProvider()
    let aiGamesProvider: ChessAIGamesProvider;
    const factory = new AchievementsFactory()
    const queueAdapter = new CacheQueueStorageAdapter(true)

    const stm = new ScheduledTasksManager()
    const clocks = new GameClockHandlersProvider(provider, stm)

    const profiles = new ProfileDataProvider()
    const pgp = new PrivateGameHandlersProvider(provider, clocks, profiles)

    const users = new UsersFactory()

    let u1: number, u2: number, u3: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id
        u3 = (await users.createUser()).id
        await factory.init()
        await provider.onApplicationBootstrap()
        await achievementsProgress.onApplicationBootstrap()
        await clocks.onApplicationBootstrap()
        await profiles.onApplicationBootstrap()
        await pgp.onApplicationBootstrap()

        aiGamesProvider = new ChessAIGamesProvider(provider);
        await aiGamesProvider.onApplicationBootstrap();



    })

    after(async function(){

        await Promise.all(
            [u1,u2].map(userId => {

                const consumer = new EventQueueConsumer
                    (userId.toString(), queueAdapter)
                return consumer.ackAll().then(() => consumer.shutdown())

            })
        )

        await profiles.onApplicationShutdown()
        await provider.onApplicationShutdown()
        await achievementsProgress.onApplicationShutdown()
        await clocks.onApplicationShutdown()

        await users.destroy()
        await factory.destroy()
        await aiGamesProvider.onApplicationShutdown();


    })

    describe('Private games flow', () => {

        //TODO: before: clear event queues

        let gameId: number

        it('Create invitation & accept by another player: should succeed & create private game', async function(){

            const { token } = await pgp.createInvitation(u1, 'w')
            const game = await pgp.acceptInvitation(u2, token)
            gameId = game.id

        })

        it('Consume events by both players on game created: should both receive game_created event', async function(){

            if(!gameId) return this.skip()

            for(let userId of [u1, u2]) {
                const consumer = new EventQueueConsumer<ChessGameCreatedEventType>
                    (userId.toString(), queueAdapter as CacheQueueStorageAdapter<ChessGameCreatedEventType>)
                const evt = await new Promise<ChessGameCreatedEventType>((resolve) => {
                    
                    consumer.addListener('consumed', (events) => {

                        events.map(e => {
                            
                            if(e.type == 'game_created') {
                                resolve(e)
                            }

                        })

                    })
                    consumer.init()

                })
                expect(evt).not.undefined
                expect(evt.type).eq('game_created')
                expect(evt.data.gameId).eq(gameId)
                expect(evt.data.mode).eq('private')
                consumer.shutdown()
            }

        })

        it('Consume events by both players on both joined: one should receive player_joined event', async function(){

            if(!gameId) return this.skip()

            const oneOf = await new Promise<PlayerJoinedEventType>((resolve) => {

                const p1Consumer = new EventQueueConsumer<PlayerJoinedEventType>
                    (u1.toString(), queueAdapter as CacheQueueStorageAdapter<PlayerJoinedEventType>),
                    p2Consumer = new EventQueueConsumer<PlayerJoinedEventType>
                    (u1.toString(), queueAdapter as CacheQueueStorageAdapter<PlayerJoinedEventType>),
                    listener = (events: PlayerJoinedEventType[]) => {

                        events.map(async e => {
                            if(e.type == 'player_joined') {
                                
                                p1Consumer.shutdown()
                                p2Consumer.shutdown()
                                resolve(e)

                            }
                        })

                    }
                    p1Consumer.addListener('consumed', listener)
                    p2Consumer.addListener('consumed', listener)
                    p1Consumer.init()
                    p2Consumer.init()

            })

            expect(oneOf).not.undefined
            expect(oneOf.type).eq('player_joined')
            expect(oneOf.data.gameId).eq(gameId)

        })

        it('Get board by all players: should return starting position', async function(){

            if(!gameId) return this.skip()

            const board = await provider.getBoard(gameId)
            expect(board).eq(StartPositionFEN)

        })

        it('Check valid moves from starting position: should contain all possible moves', async function(){

            const valid = provider.getValidMoves(StartPositionFEN, [], 'w')
            expect(valid.length).gte(20)

            const invalid_position = provider.getValidMoves(StartPositionFEN, [], 'b')
            expect(invalid_position.length).eq(0)


        })

        it('Make moves by players not participating in game: should error', async function(){

            if(!gameId) return this.skip()

            try {

                await provider.makeMove(
                    u3, gameId, 'e2e4'
                )

            } catch(ex) {

                expect((ex as Error).message).contain('not a participant')

            }

        })

        it('Make moves by players in order: should succeed, update game history & produce move events', async function(){

            if(!gameId) return this.skip()

            await provider.makeMove(
                u1, gameId, 'e2e4'
            )
            await provider.makeMove(
                u2, gameId, 'e7e5'
            )

            const history = await provider.getHistory(gameId)

            expect(history.length).eq(2)

            expect(history[0].by).eq('w')
            expect(history[0].gameId).eq(gameId)
            expect(history[0].move).eq('e2e4')
            expect(history[0].orderNum).eq(0)
            expect(history[0].result).eq('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')

            expect(history[1].by).eq('b')
            expect(history[1].gameId).eq(gameId)
            expect(history[1].move).eq('e7e5')
            expect(history[1].orderNum).eq(1)
            expect(history[1].result).eq('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2')

            const [p1events, p2events] = await Promise.all([u1, u2].map(userId => {

                const consumer = new EventQueueConsumer<GameEvent<string, any>>(
                        userId.toString(), queueAdapter as CacheQueueStorageAdapter<GameEvent<string, any>>
                    );
                const events: GameEvent<string, any>[] = [];

                return new Promise<GameEvent<string, any>[]>((resolve) => {

                    let finalizer = setTimeout(() => resolve(events), 1000);

                    consumer.addListener('consumed', (items) => {

                        clearTimeout(finalizer);
                        events.push(...items);
                        finalizer = setTimeout(() => resolve(events), 100);

                    });
                    consumer.init();

                });
            }));

            //TODO: test exact match on clean queues
            expect(p1events.filter(e => e.type == 'move').length).gte(2)
            expect(p2events.filter(e => e.type == 'move').length).gte(2)

        })

        it('Finish a game by abandoning: should update game status & produce game_finish events', async function(){

            if(!gameId) return this.skip()

            await provider.resign(gameId, u1)

            const [p1events, p2events] = await Promise.all([u1, u2].map(userId => {

                const consumer = new EventQueueConsumer<GameEvent<string, any>>(
                        userId.toString(), queueAdapter as CacheQueueStorageAdapter<GameEvent<string, any>>
                    ),
                    events: GameEvent<string, any>[] = []

                return new Promise<GameEvent<string, any>[]>((resolve) => {

                    let finalizer = setTimeout(() => resolve(events), 1000)

                    consumer.addListener('consumed', (items) => {

                        clearTimeout(finalizer)
                        events.push(...items)
                        finalizer = setTimeout(() => resolve(events), 100)

                    })
                    consumer.init()

                })

            }))

            const p1finishEvent = p1events.find(e => e.type == 'game_finished')! as GameFinishedEventType,
                p2finishEvent = p2events.find(e => e.type == 'game_finished')! as GameFinishedEventType

            expect(p1finishEvent).not.undefined
            expect(p1finishEvent.data.gameId).eq(gameId)
            expect(p1finishEvent.data.result).eq('loss')
            expect(p1finishEvent.data.reason).eq('resigned')

            expect(p2finishEvent).not.undefined
            expect(p2finishEvent.data.gameId).eq(gameId)
            expect(p2finishEvent.data.result).eq('win')
            expect(p2finishEvent.data.reason).eq('resigned')

        })

        it('List finished games: should contain recently played game for both participants', async function(){

            const p1list = await provider.listFinishedGames(u1, 10, 0, true, ['private'])

            expect(p1list.length).eq(1)
            expect(p1list[0].gameId).eq(gameId)

            const p2list = await provider.listFinishedGames(u2, 10, 0, true, ['private'])

            expect(p2list.length).eq(1)
            expect(p2list[0].gameId).eq(gameId)

        })
        it('should successfully import a valid game', async () => {
            const importedMoves = [
                {
                    move: 'e2e4',
                    result: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
                },
                {
                    move: 'e7e5',
                    result: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
                },
                {
                    move: 'g1f3',
                    result: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2'
                },
                {
                    move: 'b8c6',
                    result: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3'
                }
            ];



            const game = await provider.createImportedGame(
                u1,
                'ai',
                importedMoves,
                'w',
                4
            );

            expect(game).to.deep.include({
                id: game.id,
                mode: 'ai',
                rating: 4
            });
        });
        it('should import a game that ends in checkmate and mark it as win', async () => {
            const importedMoves = [
                {
                    move: 'f2f3',
                    result: 'rnbqkbnr/pppppppp/8/8/8/5P2/PPPPP1PP/RNBQKBNR b KQkq - 0 1'
                },
                {
                    move: 'e7e5',
                    result: 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2'
                },
                {
                    move: 'g2g4',
                    result: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2'
                },
                {
                    move: 'd8h4',
                    result: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'
                }
            ];

            const game = await provider.createImportedGame(u1,'ai',importedMoves,'w',3);

            const result = await provider.getGameResult(u1, game.id);
            expect(result).to.equal('loss');

            const status = await provider.getGameStatus(game.id);

            expect(status.finished).to.equal(true);
            expect(status.winnerId).to.equal(0);

            const history = await provider.getHistory(game.id);
            expect(history.length).to.equal(importedMoves.length);



        });
        it('AI game win should trigger achievement progress update', async function () {
            const moves = [
                {
                    move: 'e2e4',
                    result: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
                },
                {
                    move: 'f7f6',
                    result: 'rnbqkbnr/ppppp1pp/5p2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
                },
                {
                    move: 'f1c4',
                    result: 'rnbqkbnr/ppppp1pp/5p2/8/2B1P3/8/PPPP1PPP/RNBQK1NR b KQkq - 1 2'
                },
                {
                    move: 'g7g5',
                    result: 'rnbqkbnr/ppppp2p/5p2/6p1/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 0 3'
                },
                {
                    move: 'd1h5',
                    result: 'rnbqkbnr/ppppp2p/5p2/6pQ/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 1 3'
                }
            ];

            const game = await provider.createImportedGame(u1, 'ai', moves, 'w', 1);

            const result = await provider.getGameResult(u1, game.id);
            const status = await provider.getGameStatus(game.id);
            expect(result).to.equal('win');
            expect(status.finished).to.be.true;
            expect(status.winnerId).to.equal(u1);
            await new Promise((r) => setTimeout(r, 100))

            const awards = await factory.getAchievements(u1);
            const aiAward = awards.find(a => a.achievement_id === 10);
            expect(aiAward).to.exist;
            expect(aiAward!.value).to.equal(1);



        });
        it('should throw WrongMoveError on invalid move notation during import', async () => {
            const invalidMoves = [{move: 'e9e4',result: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'}];

            try {
                await provider.createImportedGame(u1, 'ai', invalidMoves, 'w', 1);

            } catch (e) {

                    const errorName = (e as any).constructor.name;
                    expect(errorName).to.equal('WrongMoveError');
                    expect((e as Error).message).to.include('Invalid UCI move notation');

            }
        });







    });
});