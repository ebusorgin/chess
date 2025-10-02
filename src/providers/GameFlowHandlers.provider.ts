import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ChessMovesHistoryFactory } from "./factory/ChessMovesHistory.factory";
import { ChessGamesFactory } from "./factory/ChessGames.factory";
import { EventQueueDispatcher } from "../modules/events/EventQueueDispatcher.module";
import { CacheQueueStorageAdapter } from "../modules/events/adapters/Cache.QueueStorageAdapter";
import { ChessActiveGamesListEntry, ChessGameMode, ChessGamePosition, IChessGame, IChessGamePlayer, IChessGameStatus, SupportedChessGameModes } from "../types/model/ChessGame.model";
import {IChessGameImportedMove, IChessGameMove} from "../types/model/ChessGameMoves.model";
import { ChessGameMoveEventType } from "../types/events/event_types/GameMove.event";
import { randomUUID } from "crypto";
import { ChessGameFlow } from "./hooks/GameFlow.hooks";
import { DLM } from "../modules/DistributedLock.module";
import { ChessGameCreatedEventType } from "../types/events/event_types/GameCreated.event";
import { CacheClient } from "../modules/CacheClient.module";
import { PlayerJoinedEventType } from "../types/events/event_types/PlayerJoined.event";
import { ProfilesFactory } from "./factory/Profiles.factory";
import { IProfile } from "../types/model/Profile.model";
import { ChessGameFinishReason, ChessGameFinishResult, GameFinishedEventType } from "../types/events/event_types/GameFinished.event";
import { GameFinishMessaging } from "./events/GameFinish.events";
import { GameFinishedError, GameNotFoundError, NotGameParticipantError } from "../types/errors/GameAccessibility.errors";
import { UnexpectedBoardStateError, WrongMoveError } from "../types/errors/WrongMove.errors";
import { InvalidParameterError } from "../types/errors/InvalidParameter.errors";
import { AsyncLock } from "../modules/AsyncLock.module";
import { Chess } from "chess-js";
import { FENtoTurnSide } from "../modules/helpers/chess/FENToBoard.helpers";
import { FENToAvailUCIMoves } from "../modules/helpers/chess/Notations.helpers";
import {StartPositionFEN} from "../constants/Board.constants";
import { ImportedGamesGamemodes } from "../constants/GamesListing.constants";
import {ExtendedChessValidator} from "../modules/helpers/chess/ExtendedChessValidator";

const DEFAULT_GAME_STATUS_CACHE_TTL = 300; // 5 min
const DEFAULT_GAME_HISTORY_CACHE_TTL = 300; // 5 min
const DEFAULT_GAME_LISTS_CACHE_TTL = 3600; // 1 hour

@Injectable()
export class GameFlowHandlersProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private history: ChessMovesHistoryFactory
    public games: ChessGamesFactory
    private profiles: ProfilesFactory
    private event_dispatcher: EventQueueDispatcher
    private cache: CacheClient
    private gamefinish_events: GameFinishMessaging
    public startupLock: AsyncLock
    public shutdownLock: AsyncLock

    constructor(){

        this.games = new ChessGamesFactory()
        this.history = new ChessMovesHistoryFactory()
        this.profiles = new ProfilesFactory()
        this.event_dispatcher = new EventQueueDispatcher(
            new CacheQueueStorageAdapter(false)
        )
        this.cache = new CacheClient()
        this.gamefinish_events = new GameFinishMessaging()
        this.startupLock = new AsyncLock()
        this.shutdownLock = new AsyncLock()
        this.startupLock.acquire()
    }

    private gamefinish_events_unsub?: () => void

    async onApplicationBootstrap() {
        await this.history.init()
        await this.games.init()
        await this.profiles.init()
        await this.event_dispatcher.init()
        this.initGameFinishMessageHandler()
        this.startupLock.release()
    }

    private initGameFinishMessageHandler(){
        const sub = this.gamefinish_events.subscribe(async msg => {
            if(!msg.status.finished)
                msg.status.finished = true // override if missing in initial message
            await this.finishGame(msg.gameId, msg.status, msg.reason)
        })

        this.gamefinish_events_unsub = () => sub.unsubscribe()
    }

    private unsubGameFinishMessageHandler(){
        if(this.gamefinish_events_unsub) this.gamefinish_events_unsub()
    }

    async onApplicationShutdown(signal?: string) {
        //wait a bit until all pending dependent providers shutdown locks acquisition
        await new Promise(r => setTimeout(r, 100))
        await this.shutdownLock.acquire()
        await this.history.destroy()
        await this.games.destroy()
        await this.profiles.destroy()
        await this.event_dispatcher.shutdown()
        this.unsubGameFinishMessageHandler()
        this.shutdownLock.release()
    }

    async createGame(mode: ChessGameMode, rating: number = 0) {

        const { game } = await this.games.createGame(mode, rating)

        for(let handler of ChessGameFlow.getGameCreateHandlers(mode))
            await handler(game)

        return game

    }

    async getGame(gameId: number){

        let cache_key = 'game:'+gameId,
            cached = await this.cache.get<IChessGame>(cache_key)

        if(!cached) {

            const game = await this.games.getById(gameId)
            if(!game) throw new GameNotFoundError('Game with id #'+gameId+' not found')
            cached = game
            await this.cache.set(cache_key, cached, DEFAULT_GAME_STATUS_CACHE_TTL)

        }

        return cached

    }

    async getHistory(gameId: number){

        let cache_key = 'gamehistory:'+gameId,
            cached = await this.cache.lrange<IChessGameMove>(cache_key, 0)

        if(!cached.length) {

            const history = await this.history.getHistory(gameId)
            cached = history
            if(cached.length)
                await this.cache.rpush(cache_key, cached, DEFAULT_GAME_HISTORY_CACHE_TTL)

        }

        return cached

    }

    async pushToHistory(entries: IChessGameMove[]) {

        let cache_key = 'gamehistory:'+entries[0].gameId,
            history = await this.getHistory(entries[0].gameId)

        history.push(...entries)
        await Promise.all([
            this.history.addToHistory(entries),
            this.cache.rpush(cache_key, entries, DEFAULT_GAME_HISTORY_CACHE_TTL)
        ])
        return history

    }

    async getGameStatus(gameId: number){

        let cache_key = 'gamestatus:'+gameId,
            cached = await this.cache.get<IChessGameStatus>(cache_key)

        if(!cached) {
            const status = await this.games.getStatus(gameId)
            cached = status
            await this.cache.set(cache_key, cached, DEFAULT_GAME_STATUS_CACHE_TTL)
        }

        return cached

    }

    async getGameResult(userId: number, gameId: number, verifyParticipant: boolean = true) {

        const entry = await this.games.getGameFinishInfo(gameId, verifyParticipant ? userId : undefined)

        if(!entry) return 'pending'
        else return entry.result

    }

    private async dispatchPlayerJoinedEvents(
        gameId: number,
        mode: ChessGameMode,
        board: string,
        rating: number,
        joined: IChessGamePlayer,
        profile: IProfile,
        others: (IChessGamePlayer & { profile: IProfile })[]
    ){

        const gameCreatedEvent : ChessGameCreatedEventType = {

            type: 'game_created', id: randomUUID(),
            data: {
                gameId, mode,
                fen: board,
                moves: this.getValidMoves(
                    board, [],
                    FENtoTurnSide(board)
                ),
                playingAs: joined.position, rating
            }

        }

        await this.event_dispatcher.dispatch(joined.userId.toString(), [gameCreatedEvent])

        others.map(player => {

            if(player.userId && player.userId != joined.userId) {

                const joinedEvent : PlayerJoinedEventType = {

                    type: 'player_joined',
                    id: randomUUID(),
                    data: {
                        //TODO: adapt to AI profiles management policy
                        userId: joined.userId || Math.floor(Math.random() * 100_000),
                        profile,
                        gameId, playingAs: joined.position,
                        at: Date.now()
                    }

                }

                this.event_dispatcher.dispatch(player.userId.toString(), [joinedEvent])

            }

        })

        const prevJoined = others.map(player => {

            const prevJoinedEvent : PlayerJoinedEventType = {

                type: 'player_joined',
                id: randomUUID(),
                data: {
                    userId: player.userId,
                    profile: player.profile,
                    gameId, playingAs: player.position,
                    at: Date.now()
                }

            }

            return prevJoinedEvent

        })

        this.event_dispatcher.dispatch(joined.userId.toString(), prevJoined)

    }

    async joinGame(
        gameId: number,
        userId: number,
        playingAs: ChessGamePosition,
        isNotificationsEnabled: boolean = true,
    ) {

        const lock = await DLM.acquire(['gamejoin:'+gameId])

        try {

            const [game, status] = await Promise.all([
                this.getGame(gameId), this.getGameStatus(gameId)
            ])
            if(status.finished) throw new GameFinishedError('Cannot join already finished game #'+gameId)

            const others : (IChessGamePlayer & { profile: IProfile })[] = await Promise.all(
                (await this.getAllPlayers(gameId))
                .map(async p => ({...p, profile: await this.profiles.getUserProfile(p.userId)}))
            )
                
            const player = await this.games.assignPlayer(userId, gameId, playingAs),
                profile = userId ? await this.profiles.getUserProfile(userId) :
                    //TODO: adapt to AI profiles management policy
                    this.profiles.getProfileDefaults(userId)

            if(!userId) profile.userId = Math.round(Math.random() * 100_000)

            await this.cache.set('pog:'+gameId, [...others, player], DEFAULT_GAME_STATUS_CACHE_TTL)

            const boardHandler = ChessGameFlow.getInitialBoardHandler(game.mode)
            if(!boardHandler)
                throw new UnexpectedBoardStateError(
                    'Cannot produce initial board state for gamemode "'+game.mode+'" as a producer is not registered'
                )

            const { board } = await boardHandler(game)

            isNotificationsEnabled?this.dispatchPlayerJoinedEvents(gameId, game.mode, board, game.rating, player, profile, others):null

            for(let handler of ChessGameFlow.getGameJoinHandlers(game.mode))
                await handler(game, player)

            return player

        } finally {

            await DLM.release(lock)

        }

    }

    /**
     * TEST USE ONLY: should not be involved in actual game flow logic
     */
    async setBoardFromFEN(gameId: number, fen: string): Promise<string> {
        const game = await this.getGame(gameId);
        const status = await this.getGameStatus(gameId);
        const players = await this.getAllPlayers(gameId);

        if (status.finished)
            throw new GameFinishedError(`Cannot set board for finished game #${gameId}`);

        const chess = new Chess();
        try {
            chess.load(fen);
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            throw new InvalidParameterError("Provided FEN string is invalid: " + msg);
        }

        await this.history.clearHistory(gameId);
        await this.cache.del('gamehistory:' + gameId);

        const initialMove: IChessGameMove = {
            gameId,
            by: FENtoTurnSide(fen),
            orderNum: 0,
            move: 'startpos',
            result: fen,
            iat: Date.now()
        };

        await this.pushToHistory([initialMove]);

        status.finished = false;
        status.winnerId = 0;
        status.drawn = false;
        await this.games.updateGameStatus(gameId, status);
        await this.cache.set('gamestatus:' + gameId, status, DEFAULT_GAME_STATUS_CACHE_TTL);

        this.dispatchMoveMadeEvents(
            [{ ...initialMove, untilDraw: -1 }],
            [initialMove],
            players
        );

        return fen;
    }


    private async getCachedActiveGames(userId: number, mode?: ChessGameMode[]) {

        let games: ChessActiveGamesListEntry[] = [],
            modes = mode || SupportedChessGameModes

        const cachedResults = await Promise.all(modes.map(async mode => {
            let cached = await this.cache.get<ChessActiveGamesListEntry[]>(
                'activegames:'+userId+':'+mode
            )
            if(cached) {
                games.push(...cached)
                return { mode, exists: true }
            } else return { mode, exists: false }
        }))

        const missing = cachedResults.filter(cr => cr.exists == false).map(cr => cr.mode)

        const result = await this.games.getLastActiveGames(userId, missing),
            toCache: {[key in ChessGameMode]?: ChessActiveGamesListEntry[]} = {}

        result.map(game => {
            if(!toCache[game.mode]) toCache[game.mode] = [game]
            else toCache[game.mode]!.push(game)
            games.push(game)
        })

        await Promise.all(Object.keys(toCache).map(async mode => {
            await this.cache.set('activegames:'+userId+':'+mode, toCache[mode], DEFAULT_GAME_LISTS_CACHE_TTL)
        }))

        return games.sort((g1, g2) => g1.createdAt < g2.createdAt ? -1 : 1)

    }
    private async flushActiveGamesCache(userId: number){

        await this.cache.mdel(SupportedChessGameModes.map(
            mode => 'activegames:'+userId+':'+mode
        ))

    }

    async listActiveGames(userId: number, mode?: ChessGameMode[]){

        return await this.games.getLastActiveGames(userId, mode)

    }

    async countActiveGames(userId: number, mode?: ChessGameMode[]) {

        return await this.games.countActiveGames(userId, 0, mode)

    }

    private async flushTotalFinishedGamesCache(userId: number){

        await this.cache.mdel(SupportedChessGameModes.map(
            mode => 'totalgames:'+userId+':'+mode
        ))

    }

    async getTotalFinishedGames(userId: number, withMoves: boolean, mode?: ChessGameMode[]) {

        //TODO: re-implement caching mechanism
        return await this.games.getTotalFinishedGames(userId, withMoves, mode)

    }

    private async getCachedFinishedGames(
        userId: number,
        limit: number,
        page: number,
        withMoves: boolean,
        mode?: ChessGameMode[]
    ){

        //TODO: rework caching mechanism including limits, pagenumbers, withMoves & opponents info
        // ^ use caching keys indexing list for population & cleanup

        const games = await this.games.getLastFinishedGames(userId, limit, page, withMoves, mode),
            opponentProfiles = await this.profiles.getProfiles(
                games.map(g => g.opponent ? g.opponent.userId : 0).filter(id => id > 0)
            )

        return games.map(game => {
            return {
                ...game,
                opponent:
                    game.opponent
                        ? opponentProfiles.find(p => p.userId == game.opponent!.userId && !p.hidden)
                        : undefined
            }
        })

    }
    private async flushFinishedGamesCache(userId: number){

        await this.cache.mdel(SupportedChessGameModes.map(
            mode => 'finishedgames:'+userId+':'+mode
        ))

    }

    async listFinishedGames(
        userId: number,
        limit: number,
        page: number,
        withMoves: boolean,
        mode?: ChessGameMode[]
    ) {

        return await this.getCachedFinishedGames(userId, limit, page, withMoves, mode)

    }

    async finishGame(
        gameId: number,
        status: Omit<IChessGameStatus, 'gameId' | 'updatedAt'>,
        reason: ChessGameFinishReason,
        interrupt: boolean = false
    ) {

        const players = await this.getAllPlayers(gameId)

        await Promise.all(
            [
                // update game status
                this.games.updateGameStatus(gameId, status),
                // cache game status entry
                this.cache.set('gamestatus:'+gameId, status, DEFAULT_GAME_STATUS_CACHE_TTL),

                ...players.map(async p => {
            
                    await Promise.all([
                        // flush participant's finished games cache
                        this.flushFinishedGamesCache(p.userId),
                        // flush participant's active games cache
                        this.flushActiveGamesCache(p.userId),
                        // flush participant's total finished gam counters cache
                        this.flushTotalFinishedGamesCache(p.userId),
                        // set participant-related game finish reason tracking info
                        this.games.setGameFinishInfo(
                            gameId, p.userId,
                            interrupt ? 'interrupt' :
                            status.drawn ? 'draw' :
                            p.userId == status.winnerId ? 'win' : 'loss',
                            reason
                        )
                    ])
            
                })

            ]
        )

        // collect & dispatch game_finish events
        let results : { playerId: number, result: ChessGameFinishResult, reason: ChessGameFinishReason }[] =
            players.map(p => ({
                playerId: p.userId,
                result: interrupt ? 'interrupt' :
                    status.drawn ? 'draw' : 
                    p.userId == status.winnerId ? 'win' : 'loss',
                    reason
            }))
        const game = await this.getGame(gameId)
        if(!ImportedGamesGamemodes.includes(game.mode))
            this.dispatchGameFinishEvents(gameId, players, results)

    }

    async getAllPlayers(gameId: number) {

        const cache_key = 'pog:'+gameId

        let cached : IChessGamePlayer[] | undefined = await this.cache.get(cache_key)
        if(!cached) {

            const players = await this.games.getPlayersOfGame(gameId)
            cached = players
            await this.cache.set(cache_key, players, DEFAULT_GAME_STATUS_CACHE_TTL)

        }
        return cached

    }

    async getPlayerOfGame(gameId: number, userId: number) {

        return (await this.getAllPlayers(gameId)).find(user => user.userId == userId)

    }

    async getPlayerByPosition(gameId: number, position: ChessGamePosition) {

        return (await this.getAllPlayers(gameId)).find(user => user.position == position)

    }

    dispatchMoveMadeEvents(
        moves: (IChessGameMove & { untilDraw: number })[],
        history: IChessGameMove[],
        players: IChessGamePlayer[]
    ){

        if(!moves.length) throw new WrongMoveError('No moves to dispatch')

        players.map(async p => {

            const move = moves[moves.length - 1]

            const evt : ChessGameMoveEventType = {
                
                type: 'move',
                id: randomUUID(),
                data: {
                    ...move,
                    result_fen: move.result,
                    moves: this.getValidMoves(moves[moves.length - 1].result, history, p.position)
                }
            }

            await this.event_dispatcher.dispatch(
                p.userId.toString(),
                [evt]
            )

        })

    }

    private dispatchGameFinishEvents(
        gameId: number,
        players: IChessGamePlayer[],
        results: { playerId: number, result: ChessGameFinishResult, reason: ChessGameFinishReason }[]
    ) {

        players.map(player => {

            const data = results.find(r => r.playerId == player.userId)
            if(!data) throw new Error(
                'Player #'+player.userId+' of game #'+gameId+' did not receive a game finish result'
            )

            const { result, reason } = data

            const evt : GameFinishedEventType = {

                id: randomUUID(),
                type: 'game_finished',
                data: {
                    gameId, result, reason,
                }
    
            }

            this.event_dispatcher.dispatch(player.userId.toString(), [evt])

        })

    }

    async makeMove(
        userId: number,
        gameId: number,
        playerMove: string,
        playingAs?: ChessGamePosition
    ) {

        const lock = await DLM.acquire(['gamemove:'+gameId])

        try {

            const player : IChessGamePlayer | undefined =
                userId == 0 // automated moves do not require participation check
                ? { userId: 0, gameId, resigned: false, position: playingAs || 'w' }
                : await this.getPlayerOfGame(gameId, userId)

            if(!player)
                throw new NotGameParticipantError('Player #'+userId+' is not a participant of game #'+gameId+' or has not joined yet')

            let [game, status, history] = await Promise.all([
                this.getGame(gameId),
                this.getGameStatus(gameId),
                this.getHistory(gameId)
            ])

            if(!game) throw new GameNotFoundError('Game #'+gameId+' does not exist')
            if(status.finished) throw new GameFinishedError('Cannot make any more moves: game #'+gameId+' already finished')

            let move: Omit<IChessGameMove, 'result'> & { result?: string } = {
                gameId, by: player.position, orderNum: history.length,
                move: playerMove, iat: new Date().getTime()
            }

            let movesBefore = history.length

            for(let handler of ChessGameFlow.getMoveHandlers(game.mode))
                move = await handler(move, history, status, player)

            const movesMade = [
                ...history.slice(movesBefore)
            ]

            if(!move.result && movesMade.length == 0) throw new UnexpectedBoardStateError(
                `Resulting board state has not been generated after processing move ${
                    move.move
                } in game #${game.id} (${game.mode})`
            )
            else if(movesMade.length == 0) movesMade.push(move as IChessGameMove)

            history = await this.pushToHistory(movesMade)

            const players = await this.getAllPlayers(gameId)

            const untilDraw = await ChessGameFlow.getDrawCheckHandler(game.mode)
                (game, players, history)

            this.dispatchMoveMadeEvents(
                movesMade.map((move, idx) => ({
                    ...move, untilDraw: idx >= movesMade.length - 1 ? untilDraw : -1
                })),
                history,
                players
            )

            if(status.finished) {
                let reason!: ChessGameFinishReason
                for(let handler of ChessGameFlow.getGameFinishHandlers(game.mode))
                    reason = await handler(game, status, history, players)
                if(!reason) reason = 'checkmate'; //placeholder
                await this.finishGame(gameId, status, reason)
            }

            return movesMade[movesMade.length - 1].result

        } finally { await DLM.release(lock) }

    }

    getValidMoves(board: string, history: IChessGameMove[], playingAs: 'w' | 'b'): string[] {

        const playside = FENtoTurnSide(board)

        if(playside != playingAs) return []

        const moves = FENToAvailUCIMoves(board)

        return moves

    }

    async getPlaySide(userId: number, gameId: number){

        return await this.games.getPlayerPlayside(userId, gameId)

    }

    async getBoard(gameId: number){

        const lock = await DLM.acquire(['gamemove:'+gameId])

        try {

            const lastmove = await this.history.getLastMove(gameId)
            if(!lastmove) {

                const game = await this.getGame(gameId),
                    boardHandler = ChessGameFlow.getInitialBoardHandler(game.mode)

                if(!boardHandler)
                    throw new UnexpectedBoardStateError(
                        'Cannot produce initial board state for gamemode "'+game.mode+'" as a producer is not registered'
                    )
                
                let { board } = await boardHandler(game)
                return board

            } else return lastmove.result

        } finally { await DLM.release(lock) }

    }

    async exportHistory(gameId: number) {

        const game = await this.getGame(gameId)

        const history = await this.getHistory(gameId),
            handler = ChessGameFlow.getHistoryExportHandler(game.mode)

        if(!handler) throw new InvalidParameterError(
            `Game history export handler unavailable for game mode "${game.mode}"`
        )

        const result = await handler(game, history)

        return result

    }

    async getClock(gameId: number){

        const game = await this.getGame(gameId)
        if(!game) throw new GameNotFoundError('Game #'+gameId+' not found')

        const status = await this.getGameStatus(gameId)
        if(status.finished) return undefined

        const handler = ChessGameFlow.getClockDataHandler(game.mode)
        if(!handler) return undefined

        return await handler(game)

    }

    async resign(gameId: number, userId: number, reason: ChessGameFinishReason = 'resigned') {

        const lock = await DLM.acquire(['gamejoin:'+gameId, 'gamemove:'+gameId])

        try {

            const players = await this.getAllPlayers(gameId),
                player = players.find(p => p.userId == userId)

            if(!player)
                throw new NotGameParticipantError(`User #${userId} cannot resign from game #${gameId} since not listed in game participants`)
            else if(player.resigned)
                throw new NotGameParticipantError(`User #${userId} already resigned from game #${gameId}`)

            const status = await this.getGameStatus(gameId)

            if(status.finished) throw new NotGameParticipantError(
                `Cannot resign from finished game; Game ID: #${gameId}; User ID: #${userId}`
            )

            players.map(p => {
                if(p.userId == userId) {
                    p.resigned = true
                }
            })

            await Promise.all([
                this.cache.set('pog:'+gameId, players, DEFAULT_GAME_STATUS_CACHE_TTL),
                this.games.resignPlayer(userId, gameId)
            ])

            const [game, history] = await Promise.all([
                this.getGame(gameId),
                this.getHistory(gameId)
            ])

            const onResignHandler = ChessGameFlow.getResignHandler(game.mode),
                finishResult = onResignHandler ? await onResignHandler(game, players, player.userId, history) : 'loss'

            const playersLeft = players.filter(p => p.resigned == false && p.userId != userId)

            const winner = playersLeft.length ? playersLeft[0] : undefined

            status.finished = true
            status.winnerId = !winner || finishResult == 'interrupt' ? 0 : winner.userId
            status.drawn = false
            await this.finishGame(gameId, status, reason, finishResult == 'interrupt')

            for(let handler of ChessGameFlow.getGameFinishHandlers(game.mode))
                await handler(game, status, history, players)

        } finally { await DLM.release(lock) }

    }
    async createImportedGame(
        userId: number,
        mode: ChessGameMode,
        moves: IChessGameImportedMove[],
        color: 'w' | 'b',
        rating: number
    ) {
        const handler = ChessGameFlow.getHistoryImportHandler(mode)
        if (!handler) {
            throw new InvalidParameterError(
                `Game history import is unavailable for game mode "${mode}"`
            )
        }
        const validator = new ExtendedChessValidator()
        try {
            validator.validateMoveSequenceWithFen(moves)
        } catch (err: any) {
            throw new WrongMoveError(`Invalid move history: ${err.message}`)
        }


        const game = await this.createGame(mode, rating)
        const player = await this.joinGame(game.id, userId, color, false)
        const status = await this.getGameStatus(game.id)

        const history = await handler(moves, player, rating, status)

        if (status.finished) {
            let reason!: ChessGameFinishReason
            for (let handler of ChessGameFlow.getGameFinishHandlers(game.mode)) {
                reason = await handler(game, status, history, [player])
            }

            if (!reason) reason = 'checkmate' // fallback
            await this.finishGame(game.id, status, reason)
        }

        return game
    }


}