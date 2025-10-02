import { ChessGameFinishReason, ChessGameFinishResult } from "../../types/events/event_types/GameFinished.event"
import { ChessGameMode, ChessGamePosition, IChessGame, IChessGamePlayer, IChessGameStatus } from "../../types/model/ChessGame.model"
import { IChessGameImportedMove, IChessGameMove } from "../../types/model/ChessGameMoves.model"
import { IGameClockData } from "../../types/model/GameClock.model"

type GameMoveHandler = (
    move: Omit<IChessGameMove, 'result'> & { result?: string },
    history: IChessGameMove[],
    status: IChessGameStatus,
    player: IChessGamePlayer
) => Promise<IChessGameMove>

type GameAfterCreateHandler = (game: IChessGame) => Promise<void>

type GameAfterJoinHandler = (game: IChessGame, player: IChessGamePlayer) => Promise<void>

type GameInitialBoardHandler = (game: IChessGame) => Promise<{ board: string, /*history: IChessGameMove[]*/}>

type GameClockDataHandler = (game: IChessGame) => Promise<IGameClockData<ChessGamePosition> | undefined>

type GameResignHandler = (
    game: IChessGame,
    players: IChessGamePlayer[],
    resignedUserid: number,
    history: IChessGameMove[]
) => Promise<ChessGameFinishResult>

type GameDrawCheckHandler = (
    game: IChessGame,
    players: IChessGamePlayer[],
    history: IChessGameMove[]
) => number | Promise<number>

type GameDrawDecisionHandler = (game: IChessGame, history: IChessGameMove[], responderPlayside: ChessGamePosition) => boolean

type GameHistoryExportHandler = (game: IChessGame, history: IChessGameMove[]) => Promise<string>

type GameHistoryImportHandler = (
    history: IChessGameImportedMove[],
    player: IChessGamePlayer,
    rating: number,
    status: IChessGameStatus,
) => Promise<IChessGameMove[]>

const DEFAULT_DRAW_CHECK_HANDLER : GameDrawCheckHandler = () => -1

const DEFAULT_DRAW_DECISION_HANDLER : GameDrawDecisionHandler = () => false

type GameFinishedHandler = (
    game: IChessGame,
    status: IChessGameStatus,
    history: IChessGameMove[],
    players: IChessGamePlayer[]
) => Promise<ChessGameFinishReason>

export abstract class ChessGameFlow {

    private static move_handlers: {[mode in ChessGameMode]?: GameMoveHandler[]} = {}
    private static game_handlers: {[mode in ChessGameMode]?: GameAfterCreateHandler[]} = {}
    private static join_handlers: {[mode in ChessGameMode]?: GameAfterJoinHandler[]} = {}
    private static finish_handlers: {[mode in ChessGameMode]?: GameFinishedHandler[]} = {}
    private static boardinit_handlers: {[mode in ChessGameMode]?: GameInitialBoardHandler} = {}
    private static clock_handlers: {[mode in ChessGameMode]?: GameClockDataHandler} = {}
    private static resign_handlers: {[mode in ChessGameMode]?: GameResignHandler} = {}
    private static drawcheck_handlers: {[mode in ChessGameMode]?: GameDrawCheckHandler} = {}
    private static drawdecision_handlers: {[mode in ChessGameMode]?: GameDrawDecisionHandler} = {}
    private static export_handlers: {[mode in ChessGameMode]?: GameHistoryExportHandler} = {}
    private static import_handlers: {[mode in ChessGameMode]?: GameHistoryImportHandler} = {}

    static getMoveHandlers(mode: ChessGameMode){

        if(!this.move_handlers[mode]) this.move_handlers[mode] = []
        return this.move_handlers[mode]

    }

    static getGameCreateHandlers(mode: ChessGameMode) {

        if(!this.game_handlers[mode]) this.game_handlers[mode] = []
        return this.game_handlers[mode]

    }

    static getGameJoinHandlers(mode: ChessGameMode) {

        if(!this.join_handlers[mode]) this.join_handlers[mode] = []
        return this.join_handlers[mode]

    }

    static getResignHandler(mode: ChessGameMode){
        return this.resign_handlers[mode]
    }

    static getGameFinishHandlers(mode: ChessGameMode) {

        if(!this.finish_handlers[mode]) this.finish_handlers[mode] = []
        return this.finish_handlers[mode]

    }

    static getInitialBoardHandler(mode: ChessGameMode){
        return this.boardinit_handlers[mode]
    }

    static getClockDataHandler(mode: ChessGameMode) {
        return this.clock_handlers[mode]
    }

    static getDrawCheckHandler(mode: ChessGameMode) {
        return this.drawcheck_handlers[mode] || DEFAULT_DRAW_CHECK_HANDLER
    }

    static getHistoryExportHandler(mode: ChessGameMode){
        return this.export_handlers[mode]
    }

    static getHistoryImportHandler(mode: ChessGameMode){
        return this.import_handlers[mode]
    }

    static getAutoDrawDecisionHandler(mode: ChessGameMode){
        return this.drawdecision_handlers[mode] || DEFAULT_DRAW_DECISION_HANDLER
    }

    static registerMoveHandler(mode: ChessGameMode, handler: GameMoveHandler){
        this.getMoveHandlers(mode).push(handler)
        return handler
    }

    static registerGameCreateHandler(mode: ChessGameMode, handler: GameAfterCreateHandler){
        this.getGameCreateHandlers(mode).push(handler)
        return handler
    }

    static registerGameJoinHandler(mode: ChessGameMode, handler: GameAfterJoinHandler){
        this.getGameJoinHandlers(mode).push(handler)
        return handler
    }

    static registerGameResignHandler(mode: ChessGameMode, handler: GameResignHandler){
        this.resign_handlers[mode] = handler
        return this
    }

    static registerGameFinishHandler(mode: ChessGameMode, handler: GameFinishedHandler){
        this.getGameFinishHandlers(mode).push(handler)
        return handler
    }

    static registerInitialBoardHandler(mode: ChessGameMode, handler: GameInitialBoardHandler) {
        this.boardinit_handlers[mode] = handler
        return handler
    }

    static registerClockDataHandler(mode: ChessGameMode, handler: GameClockDataHandler) {
        this.clock_handlers[mode] = handler
        return handler
    }

    static registerDrawCheckHandler(mode: ChessGameMode, handler: GameDrawCheckHandler) {
        this.drawcheck_handlers[mode] = handler
    }

    static registerHistoryExportHandler(mode: ChessGameMode, handler: GameHistoryExportHandler) {
        this.export_handlers[mode] = handler
    }

    static registerHistoryImportHandler(mode: ChessGameMode, handler: GameHistoryImportHandler) {
        this.import_handlers[mode] = handler
    }

    static registerAutoDrawDecisionHandler(mode: ChessGameMode, handler: GameDrawDecisionHandler){
        this.drawdecision_handlers[mode] = handler
        return handler
    }

    static clearHandlers(mode: ChessGameMode){
        delete this.clock_handlers[mode]
        delete this.boardinit_handlers[mode]
        delete this.finish_handlers[mode]
        delete this.join_handlers[mode]
        delete this.game_handlers[mode]
        delete this.move_handlers[mode]
        delete this.resign_handlers[mode]
        delete this.drawcheck_handlers[mode]
        delete this.export_handlers[mode]
    }

}