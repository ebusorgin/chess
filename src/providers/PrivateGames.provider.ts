import { forwardRef, Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ChessGameFlow } from "./hooks/GameFlow.hooks";
import { IChessGameMove } from "../types/model/ChessGameMoves.model";
import { ChessGamePosition } from "../types/model/ChessGame.model";
import { GameFlowHandlersProvider } from "./GameFlowHandlers.provider";
import { GameInvitesFactory } from "./factory/GameInvites.factory";
import { ProfileDataProvider } from "./ProfileData.provider";
import { EventQueueDispatcher } from "../modules/events/EventQueueDispatcher.module";
import { CacheQueueStorageAdapter } from "../modules/events/adapters/Cache.QueueStorageAdapter";
import { WrongMoveError } from "../types/errors/WrongMove.errors";
import { PrivateGamesFinishResultMessaging } from "./events/PrivateGamesFinish.events";
import { ChessGameFinishResult } from "../types/events/event_types/GameFinished.event";
import { GameInvitesMessaging } from "./events/GameInvites.events";
import { PlayingOtherGameError } from "../types/errors/GameAccessibility.errors";
import { GameClockHandlersProvider } from "./GameClockHandlers.provider";
import { PRIVATE_GAME_INVITATION_TTL } from "../constants/PrivateGames.constants";
import { CacheClient } from "../modules/CacheClient.module";
import { FriendshipsFactory } from "./factory/Friendships.factory";
import { AccessSettingsViolationError } from "../types/errors/Access.errors";
import { ClockIncreasePerMove } from "../constants/ClocksControl.constants";
import { getMinMovesForNonInterruptedGame } from "../constants/GamesListing.constants";
import { AppNotificationDispatcher } from "./NotificationScheduler.provider";
import { StartPositionFEN } from "../constants/Board.constants";
import { FENtoTurnSide } from "../modules/helpers/chess/FENToBoard.helpers";
import { Move } from "chess-js";
import { UCItoSANmove } from "../modules/helpers/chess/Notations.helpers";
import {ExtendedChessValidator} from "../modules/helpers/chess/ExtendedChessValidator";

const getAfterMoveClockIncrease = () => 
    !process.env.DEBUG_DELAYED_ACTIONS
    ? ClockIncreasePerMove.private
    : 200 // 200 msec for testing/debugging

const validator = new ExtendedChessValidator();

type PrivateGameInviteResponseType = { type: 'accepted' | 'rejected' | 'expired' | 'cancelled', gameId: number }

@Injectable()
export class PrivateGameHandlersProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private invites: GameInvitesFactory
    private friends: FriendshipsFactory
    private cache: CacheClient
    private event_dispatcher: EventQueueDispatcher
    private pg_finish_msg: PrivateGamesFinishResultMessaging
    private pg_invite_msg: GameInvitesMessaging
    private notification_dispatcher: AppNotificationDispatcher

    constructor(
        //TODO: eliminate dependency
        private readonly games: GameFlowHandlersProvider,
        private readonly clocks: GameClockHandlersProvider,
        private readonly profiles: ProfileDataProvider,
    ){
        this.invites = new GameInvitesFactory()
        this.friends = new FriendshipsFactory()
        this.event_dispatcher = new EventQueueDispatcher(
            new CacheQueueStorageAdapter(false)
        )
        this.cache = new CacheClient()
        this.pg_finish_msg = new PrivateGamesFinishResultMessaging()
        this.pg_invite_msg = new GameInvitesMessaging()
        this.notification_dispatcher = new AppNotificationDispatcher()
    }

    async onApplicationBootstrap() {
        await this.invites.init()
        await this.friends.init()
        this.clocks.registerClockTimeoutHandler('online', (gameId, winnerId, loserId) => {
            this.pg_finish_msg.send({
                gameId, userId: winnerId, result: 'win'
            })
            this.pg_finish_msg.send({
                gameId, userId: loserId, result: 'loss'
            })
        })
        this.registerGameFlowHandlers()
    }

    async onApplicationShutdown(signal?: string) {
        await this.invites.destroy()
        await this.friends.destroy()
    }

    async createInvitation(userId: number, playingAs: ChessGamePosition | 'any', recipient: number = 0) {
        if(playingAs == 'any') playingAs = Math.random() < 0.5 ? 'w' : 'b'
        const { invite, isNew, isMutual } = await this.invites.createInvitation(userId, 'private', playingAs, recipient)
        return { token: this.invites.getInvitationToken(invite), isNew, isMutual }
    }

    private async checkInvitationAllowedBySettings(from: number, to: number) {

        const setting = await this.profiles.getProfileSetting(to, 'allowChallenges')

        if(!setting) return true;

        switch(setting.value) {

            case 'always': return true;
            case 'never': 
                throw new AccessSettingsViolationError(
                    'User #'+to+' has restricted inbound game invites to no one'
                );
            case 'friends':
                const friends = await this.friends.isFriendOf(from, to)
                if(!friends)
                    throw new AccessSettingsViolationError(
                        'User #'+to+' has restricted inbound game invites to friends only'
                    )
                return true;

        }

    }

    async sendInvitation(from: number, to: number, playside: ChessGamePosition | 'any')
        : Promise<{
        token: string;
        isMutual: boolean;
        gameId: number;
    }> {

        const initiatorGames = await this.games.countActiveGames(from, ['online', 'private'])
        if (initiatorGames) throw new PlayingOtherGameError(
            'User #' + from + ' cannot send game invites as currently playing another game', { self: true }
        )

        const playingOtherGames = await this.games.countActiveGames(to, ['online', 'private'])
        if (playingOtherGames) throw new PlayingOtherGameError(
            'User #' + to + ' cannot accept game invites as currently playing other game', { self: false }
        )

        await this.checkInvitationAllowedBySettings(from, to)

        const { token, isNew, isMutual } = await this.createInvitation(from, playside, to)

        if (isMutual) {
            const game = await this.acceptInvitation(from, token)
            return { token, isMutual, gameId: game.id }
        }

        if (isNew) {
            const profile = await this.profiles.getProfile(from)

            this.pg_invite_msg.send({
                action: 'create',
                fromProfile: profile,
                token,
                to
            })

            this.notification_dispatcher.dispatchImmediateNotification('game_invite', [to])
        }

        return { token, isMutual, gameId: 0 }
    }


    private async updateInvitationNotification(action: 'accept' | 'reject', from: number, to: number, token: string) {

        this.pg_invite_msg.send({
            action,
            fromProfile: await this.profiles.getProfile(from),
            token,
            to
        })

    }

    async cancelOutgoingInvitations(userId: number) {

        await this.cache.publish('gameinvite_cancel:'+userId, true)

    }

    async waitForInvitationResponse(token: string): Promise<PrivateGameInviteResponseType> {

        const entry = await this.invites.getInvitationByToken(token),
            remaining = entry.iat - Date.now() + PRIVATE_GAME_INVITATION_TTL

        if(!entry.recipient) throw new Error(
            'Game invite #'+entry.id+' issued by #'+entry.issuer+' does not contain recipient identifier'
        )

        let response: PrivateGameInviteResponseType

        if(remaining <= 0) return { type: 'expired', gameId: 0 }

        response = await new Promise<PrivateGameInviteResponseType>(async (resolve) => {

            const cancel_sub = await this.cache.subscribe('gameinvite_cancel:'+entry.issuer, () => {

                response_sub.cancel()
                cancel_sub.cancel()
                clearTimeout(timeout)
                this.invites.rejectInvitation(token, entry.recipient)
                this.updateInvitationNotification('reject', entry.issuer, entry.recipient, token)
                resolve({ type: 'cancelled', gameId: 0 })

            })

            const response_sub = await this.cache.subscribe<PrivateGameInviteResponseType>(
                'gameinvite:'+entry.id,
                (message) => {

                    response_sub.cancel()
                    cancel_sub.cancel()
                    clearTimeout(timeout)
                    this.updateInvitationNotification(message.type == 'accepted' ? 'accept' : 'reject', entry.issuer, entry.recipient, token)
                    resolve({ type: message.type, gameId: message.gameId })

                }
            )

            const timeout = setTimeout(() => {

                response_sub.cancel()
                cancel_sub.cancel()
                this.updateInvitationNotification('reject', entry.issuer, entry.recipient, token)
                resolve({ type: 'expired', gameId: 0 })

            }, remaining)

        })

        return response

    }

    async acceptInvitation(userId: number, token: string){
        try {

            const { issuer } = this.invites.decodeInvitationToken(token)
            this.updateInvitationNotification('accept', issuer, userId, token)
            const result = await this.invites.acceptInvitation(token, userId)
            const game = await this.games.createGame('private', 0)
            await Promise.all([
                this.games.joinGame(game.id, result.issuer, result.playside),
                this.games.joinGame(game.id, userId, result.playside == 'w' ? 'b' : 'w'),
                this.invites.assignGameToInvite(result.id, game.id)
            ])
            this.cache.publish<PrivateGameInviteResponseType>('gameinvite:'+result.id, { type: 'accepted', gameId: game.id })
            return game

        } catch(ex) {

            //backcompat: auto reject if sent through deprecated interface
            //or when any other error is thrown
            const { issuer } = this.invites.decodeInvitationToken(token)
            this.pg_invite_msg.send({
                action: 'reject',
                fromProfile: await this.profiles.getProfile(issuer),
                token, to: userId
            })
            throw ex

        }
        
    }

    async rejectInvitation(token: string, byUserId: number) {

        try {
            const { issuer } = this.invites.decodeInvitationToken(token)
            this.updateInvitationNotification('reject', issuer, byUserId, token)
            const result = await this.invites.rejectInvitation(token, byUserId)
            this.cache.publish<PrivateGameInviteResponseType>('gameinvite:'+result.id, { type: 'rejected', gameId: 0 })
        } catch(ex) {
            //backcompat: auto reject if sent through deprecated interface
            //or when any other error is thrown
            const { issuer } = this.invites.decodeInvitationToken(token)
            this.updateInvitationNotification('reject', issuer, byUserId, token)
            throw ex
        }
        

    }

    private registerGameFlowHandlers(){

        ChessGameFlow.clearHandlers('private')

        ChessGameFlow.registerInitialBoardHandler('private', async() => {

            return { board: StartPositionFEN, history: [] }

        })

        ChessGameFlow.registerGameJoinHandler('private', async (game, player) => {

            const players = await this.games.getAllPlayers(game.id)
            if(players.length != 2) return;
            // after both players joined a game, start timers countdown
            const clock = await this.clocks.updateClock(game.id, 'w')
            await this.clocks.deliverClockUpdates(game.id, clock, players.map(p => p.userId))

        })

        ChessGameFlow.registerMoveHandler('private', async(move, history, status, player) => {

            const game = await this.games.getGame(move.gameId)
            if(!game) throw new Error('Game #'+move.gameId+' does not exist')

            const players = await this.games.getAllPlayers(game.id)

            const lastMove = history.length
                ? history.sort((prev, next) => prev.orderNum < next.orderNum ? -1 : 1).slice(-1)[0]
                : undefined

            const lastBoardState = lastMove ? lastMove.result : StartPositionFEN

            if(FENtoTurnSide(lastBoardState) != player.position)
                throw new WrongMoveError('It is not player\'s turn to make a move at '+lastBoardState+': User is playing '+player.position)

            validator.load(StartPositionFEN)
            for(let move of history) {
                validator.move(UCItoSANmove(validator.fen(), move.move))
            }

            let moveResult: Move

            try {

                moveResult = validator.move(UCItoSANmove(lastBoardState, move.move))
                if(moveResult.after == lastBoardState) throw new Error('Board state not modified')

            } catch(ex) {

                throw new WrongMoveError('Invalid move '+move.move+' at '+lastBoardState+': '+(ex as Error).message)

            }

            move.result = moveResult.after

            const next = FENtoTurnSide(moveResult.after),
                finished = validator.isGameOver(),
                isDraw = validator.isDraw()

            //TODO: check repetition draw rule outside chessjs

            const opponent = players
                .find(p => p.position != player.position)
            if(!opponent)
                throw new Error('Game #'+move.gameId+' has no assigned player eligible for scoring a win')

            if(finished) {

                status.finished = true

                if(isDraw) {
                    status.drawn = true
                    for(let userId of [player.userId, opponent.userId])
                        this.pg_finish_msg.send({ gameId: game.id, userId, result: 'draw' })
                } else {
                    status.winnerId = player.userId
                    this.pg_finish_msg.send({ gameId: game.id, userId: player.userId, result: 'win' })
                    this.pg_finish_msg.send({ gameId: game.id, userId: opponent.userId, result: 'loss' })
                }
            
            }

            // update clocks
            if(finished) await this.clocks.removeClockData(game.id)
            else if(move.by != next) {
                const clock = await this.clocks.updateClock(game.id, next, { same: false, add: getAfterMoveClockIncrease() })
                await this.clocks.deliverClockUpdates(game.id, clock, players.map(p => p.userId))
            }

            return move as IChessGameMove

        })

        ChessGameFlow.registerClockDataHandler('private', async (game) => {
            const clock = await this.clocks.getClock(game.id)
            if(!clock) return undefined
            const { w, b, next } = clock
            return { w, b, next }
        })

        ChessGameFlow.registerGameResignHandler('private', async (game, players, resignedUserId, history) => {
            const winner = players.find(p => p.userId != resignedUserId),
                result : ChessGameFinishResult =
                    history.length < getMinMovesForNonInterruptedGame()
                    ? 'interrupt' : 'loss'

            this.pg_finish_msg.send({ gameId: game.id, userId: resignedUserId, result: result != 'interrupt' ? 'loss' : 'interrupt' })
            if(winner) this.pg_finish_msg.send({ gameId: game.id, userId: winner.userId, result: result != 'interrupt' ? 'win' : 'interrupt' })

            return result
        })

        ChessGameFlow.registerGameFinishHandler('private', async (game, status, history, players) => {

            await this.clocks.removeClockData(game.id);

            if (players.some(p => p.resigned)) {
                return 'resigned';
            }

            validator.load(StartPositionFEN);
            for (let move of history) {
                validator.move(UCItoSANmove(validator.fen(), move.move));
            }

            if (status.drawn || validator.isDraw()) {
                if (validator.isStalemate()) {
                    return 'stalemate';
                }

                if (validator.isInsufficientMaterial()) {
                    return 'auto_draw_insufficient_material';
                }

                if (validator.isThreefoldRepetition()) {
                    return 'auto_draw_repetition';
                }

                if (validator.isDrawByFiftyMoves()) {


                    return 'auto_draw_50moves';
                }

                return 'approved_draw';
            }


            const movesAvailable = validator.moves();

            if (movesAvailable.length === 0) {
                if (validator.inCheck()) {
                    return 'checkmate';
                } else {
                    return 'stalemate';
                }
            }

            return 'clock_expiry';

        })

        ChessGameFlow.registerDrawCheckHandler('private', (game, players, history) => {

            if (!history.length) return -1;

            const historyFens = history.map(h => h.result);
            const [movesUntilDraw, reason] = validator.countMovesUntilDraw(historyFens);

            return movesUntilDraw;
        });



        ChessGameFlow.registerHistoryExportHandler('private', async (game, history) => {

            const moves = history.map(h => h.move);

            return validator.getFullPGN(StartPositionFEN, moves);

        });


    }

}