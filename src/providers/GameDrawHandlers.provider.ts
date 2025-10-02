import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { CacheClient } from "../modules/CacheClient.module";
import { ChessGamesFactory } from "./factory/ChessGames.factory";
import { IGameDrawRequestData } from "../types/model/Draws.model";
import { EventQueueDispatcher } from "../modules/events/EventQueueDispatcher.module";
import { CacheQueueStorageAdapter } from "../modules/events/adapters/Cache.QueueStorageAdapter";
import { ChessDrawDeclinedEventType, ChessDrawRequestEventType } from "../types/events/event_types/GameDrawRequest.event";
import { ChessMovesHistoryFactory } from "./factory/ChessMovesHistory.factory";
import { DrawRequestAlreadySentError, DrawRequestInvalidatedError, DrawRequestNotFoundError } from "../types/errors/Draws.errors";
import { GameFinishedError, GameModeConditionError, GameNotFoundError, NotGameParticipantError } from "../types/errors/GameAccessibility.errors";
import { randomUUID } from "crypto";
import { ChessGameMode, IChessGame, IChessGamePlayer, IChessGameStatus } from "../types/model/ChessGame.model";
import { IChessGameMove } from "../types/model/ChessGameMoves.model";
import { GameFinishMessaging } from "./events/GameFinish.events";
import { ApprovedDrawsMessaging } from "./events/ApprovedDraws.events";
import { DRAW_AUTO_DECISION_MODES } from "../constants/DrawControl.constants";
import { ChessGameFlow } from "./hooks/GameFlow.hooks";
import { AccessDeniedError } from "../types/errors/Access.errors";

const DRAW_REQUEST_TTL = 180; // 3 min

const SUPPORTED_DRAW_REQUEST_GAMEMODES : ChessGameMode[] = [
    'online', 'private'
]

@Injectable()
export class GameDrawHandlersProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private cache: CacheClient
    private games: ChessGamesFactory
    private history: ChessMovesHistoryFactory
    private dispatcher: EventQueueDispatcher
    private finish_msg: GameFinishMessaging
    private draw_msg: ApprovedDrawsMessaging

    constructor(){
        this.cache = new CacheClient()
        this.games = new ChessGamesFactory()
        this.history = new ChessMovesHistoryFactory()
        this.dispatcher = new EventQueueDispatcher(new CacheQueueStorageAdapter(false))
        this.finish_msg = new GameFinishMessaging()
        this.draw_msg = new ApprovedDrawsMessaging()
    }

    async onApplicationBootstrap() {
        await this.dispatcher.init()
        await this.games.init()
        await this.history.init()
    }

    async onApplicationShutdown(signal?: string) {
        await this.dispatcher.shutdown()
        await this.games.destroy()
        await this.history.destroy()
    }

    private getDrawRequestEntryKey(gameId: number){
        return 'drawreq:'+gameId
    }

    private async dispatchDrawRequest(toUserId: number, request: IGameDrawRequestData) {

        const evt : ChessDrawRequestEventType = {
            type: 'draw_offer',
            id: randomUUID(),
            data: {
                gameId: request.gameId,
                atMove: request.atMove
            }
        }

        await this.dispatcher.dispatch(toUserId.toString(), [evt])

    }

    private async dispatchDrawDeclinedEvents(
        gameId: number,
        atMove: number,
        declinedBy: number,
        players: IChessGamePlayer[]
    ) {

        await Promise.all(players.map(async player => {

            if(player.userId == declinedBy) return

            const evt : ChessDrawDeclinedEventType = {

                id: randomUUID(),
                type: 'draw_declined',
                data: { gameId, atMove }

            }

            await this.dispatcher.dispatch(player.userId.toString(), [evt])

        }))

    }

    private verifyGameExists(gameId: number, game: IChessGame | null) {
        if(!game) throw new GameNotFoundError('Game #'+gameId+' has not been found')
    }

    private verifyGamemodeSupported(game: IChessGame){
        if(SUPPORTED_DRAW_REQUEST_GAMEMODES.indexOf(game.mode) == -1)
            throw new GameModeConditionError('Draw requests in '+game.mode+' games is not supported')
    }

    private verifyGameFinishStatus(gameId: number, status: IChessGameStatus){
        if(status.finished) throw new GameFinishedError(
            'Game has already been finished'
        )
    }

    private verifyParticipation(userId: number, gameId: number, players: IChessGamePlayer[]) {
        if(!players.find(p => p.userId == userId))
            throw new NotGameParticipantError('User #'+userId+' is not a player of game #'+gameId)
    }

    private verifyDrawRequestAcceptance(request: IGameDrawRequestData) {
        if(request.accepted) throw new DrawRequestInvalidatedError(
            'Draw request has already been accepted'
        )
        if(request.declined) throw new DrawRequestInvalidatedError(
            'Draw request has already been declined at current game position'
        )
    }

    private verifySentDrawRequestMoveNumber(request: IGameDrawRequestData, move: IChessGameMove | null) {
        if(request.atMove == -1 && !move) throw new DrawRequestAlreadySentError(
            'Draw request has already been issued before first move'
        )
        else if(move && request.atMove == move.orderNum)
            throw new DrawRequestAlreadySentError('Draw request has already been sent at current game position')
    }

    private verifyReceivedDrawRequestExistence(request: IGameDrawRequestData | undefined){
        if(!request)
            throw new DrawRequestNotFoundError('There is no pending draw request to accept or decline')
    }

    private verifyReceivedDrawRequestMoveNumber(request: IGameDrawRequestData, move: IChessGameMove | null) {
        if(!move && request.atMove >= 0)
            throw new Error('Draw request has been issued before first move, but no last move is registered in a game #'+request.gameId)
        else if(move && request.atMove < move.orderNum)
            throw new DrawRequestInvalidatedError(
                'Draw request invalidated due to move made after it has been issued'
            )
    }

    private verifyReceivedDrawRequestUserDiff(userId: number, request: IGameDrawRequestData){
        if(userId == request.requestedBy)
            throw new DrawRequestNotFoundError(
                'Attempted to accept own drawn request by user #'+userId+' in game #'+request.gameId
            )
    }

    private async handleAutoDrawDecision(game: IChessGame, history: IChessGameMove[], issuerUserId: number) {

        const handler = ChessGameFlow.getAutoDrawDecisionHandler(game.mode)

        const players = await this.games.getPlayersOfGame(game.id),
            issuer = players.find(p => p.userId == issuerUserId)

        if(!issuer) throw new AccessDeniedError('User #'+issuerUserId+' is not a player of game #'+game.id)

        const responderPlayside = issuer!.position == 'w' ? 'b' : 'w'

        if(handler(game, history, responderPlayside) == true) {
            this.draw_msg.send({ gameId: game.id, mode: game!.mode, users: players.map(p => p.userId) })
            this.finish_msg.send({ gameId: game.id, status: { drawn: true, finished: true, winnerId: 0 }, reason: 'approved_draw' })
        } else await this.dispatchDrawDeclinedEvents(game.id, history.length, 0, players)

    }

    async issueDrawRequest(userId: number, gameId: number) {

        const game = (await this.games.getById(gameId))!

        if(game && DRAW_AUTO_DECISION_MODES.indexOf(game.mode) != -1)
            return await this.handleAutoDrawDecision(game, await this.history.getHistory(gameId), userId)

        this.verifyGameExists(gameId, game)
        this.verifyGamemodeSupported(game)

        const status = await this.games.getStatus(gameId)

        this.verifyGameFinishStatus(gameId, status)

        const players = await this.games.getPlayersOfGame(gameId)
        this.verifyParticipation(userId, gameId, players)

        const key = this.getDrawRequestEntryKey(gameId)

        const lastmove = await this.history.getLastMove(gameId)

        let cached = await this.cache.get<IGameDrawRequestData>(key)

        if(cached) {

            this.verifySentDrawRequestMoveNumber(cached, lastmove)

            cached.requestedBy = userId
            cached.atMove = lastmove ? lastmove.orderNum : -1
            cached.accepted = false
            cached.declined = false

        } else {

            cached = {
                gameId, requestedBy: userId, atMove: lastmove ? lastmove.orderNum : -1,
                accepted: false, declined: false
            }

        }

        await this.cache.set(key, cached, DRAW_REQUEST_TTL)

        await Promise.all(players.map(async p => {
            if(p.userId != userId) await this.dispatchDrawRequest(p.userId, cached)
        }))
        
    }

    async acceptDrawRequest(userId: number, gameId: number, verify: boolean = true){

        const key = this.getDrawRequestEntryKey(gameId)

        const cached = (await this.cache.get<IGameDrawRequestData>(key))!

        let game: IChessGame

        if(verify) {

            this.verifyReceivedDrawRequestExistence(cached)
            this.verifyDrawRequestAcceptance(cached)

            game = (await this.games.getById(gameId))!

            this.verifyGameExists(gameId, game)
            this.verifyGamemodeSupported(game)

            const status = await this.games.getStatus(gameId)

            this.verifyGameFinishStatus(gameId, status)

            const lastmove = await this.history.getLastMove(gameId)

            this.verifyReceivedDrawRequestMoveNumber(cached, lastmove)
            this.verifyReceivedDrawRequestUserDiff(userId, cached)

        }

        const players = await this.games.getPlayersOfGame(gameId)

        this.verifyParticipation(userId, gameId, players)

        cached.accepted = true
        cached.declined = false
        await this.cache.set(key, cached, DRAW_REQUEST_TTL)

        this.draw_msg.send({ gameId, mode: game!.mode, users: players.map(p => p.userId) })
        this.finish_msg.send({ gameId, status: { drawn: true, finished: true, winnerId: 0 }, reason: 'approved_draw' })

    }

    async declineDrawRequest(userId: number, gameId: number) {

        const key = this.getDrawRequestEntryKey(gameId)

        const cached = (await this.cache.get<IGameDrawRequestData>(key))!

        this.verifyReceivedDrawRequestExistence(cached)
        this.verifyDrawRequestAcceptance(cached)

        const game = (await this.games.getById(gameId))!

        this.verifyGameExists(gameId, game)
        this.verifyGamemodeSupported(game)

        const status = await this.games.getStatus(gameId)

        this.verifyGameFinishStatus(gameId, status)

        const lastmove = await this.history.getLastMove(gameId)

        this.verifyReceivedDrawRequestMoveNumber(cached, lastmove)
        this.verifyReceivedDrawRequestUserDiff(userId, cached)

        const players = await this.games.getPlayersOfGame(gameId)

        this.verifyParticipation(userId, gameId, players)

        cached.accepted = false
        cached.declined = true

        await this.cache.set(key, cached, DRAW_REQUEST_TTL)
        await this.dispatchDrawDeclinedEvents(gameId, cached.atMove, userId, players)

    }

}