import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ChessGameFlow } from "./hooks/GameFlow.hooks";
import { StartPositionFEN } from "../constants/Board.constants";
import { IChessGameMove } from "../types/model/ChessGameMoves.model";
import { GameFlowHandlersProvider } from "./GameFlowHandlers.provider";
import {UCItoSANmove} from "../modules/helpers/chess/Notations.helpers";
import {ExtendedChessValidator} from "../modules/helpers/chess/ExtendedChessValidator";
import { WrongMoveError } from "../types/errors/WrongMove.errors";
import { FENtoTurnSide } from "../modules/helpers/chess/FENToBoard.helpers";
import { AchievementsProgressDispatcher } from "./Achievements.provider";

const validator = new ExtendedChessValidator();

@Injectable()
export class ChessAIGamesProvider
    implements OnApplicationBootstrap, OnApplicationShutdown {

    private awards: AchievementsProgressDispatcher

    constructor(
        private readonly games: GameFlowHandlersProvider
    ) {
        this.awards = new AchievementsProgressDispatcher()
    }

    async onApplicationBootstrap() {
        this.registerGameFlowHandlers();
    }

    async onApplicationShutdown() {
        await this.games.shutdownLock.acquire();
        try {
            // nothing to shut down
        } finally {
            this.games.shutdownLock.release();
        }
    }

    private dispatchAwardsProgressOnWin(userId: number, difficulty: number) {

        this.awards.dispatchProgress({
            userId, handler: 'ai_'+difficulty, type: 'set', progress: 1
        })

    }

    private registerGameFlowHandlers() {

        ChessGameFlow.clearHandlers('ai');

        ChessGameFlow.registerInitialBoardHandler('ai', async () => {
            return {
                board: StartPositionFEN,
                history: []
            };
        });

        ChessGameFlow.registerMoveHandler('ai', async (move, history) => {
            return move as IChessGameMove;
        });

        ChessGameFlow.registerGameFinishHandler('ai', async (game, status, history, players) => {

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

        ChessGameFlow.registerHistoryImportHandler('ai', async (history, player, rating, status) => {

            validator.load(StartPositionFEN);

            const moves = history.map((h, idx) => {
                validator.move(UCItoSANmove(validator.fen(), h.move));
                if(validator.fen() != h.result) {
                    throw new WrongMoveError(`Invalid move ${h.move} for player ${player.userId} in game ${player.gameId}`);
                }

                const extended : IChessGameMove = {
                    gameId: player.gameId,
                    by: validator.turn() === 'w' ? 'b' : 'w',
                    orderNum: idx,
                    move: h.move,
                    result: h.result,
                    iat: Date.now()
                }

                return extended

            })

            if(validator.isGameOver()) {
                status.finished = true;
                 if(validator.isDraw()) {
                    status.drawn = true;
                } else {
                    const losingSide = FENtoTurnSide(validator.fen())
                    if(losingSide != player.position) {
                        status.winnerId = player.userId;
                        this.dispatchAwardsProgressOnWin(player.userId, rating);
                    }
                }
            }

            return await this.games.pushToHistory(moves)

        })

        ChessGameFlow.registerHistoryExportHandler('ai', async (game, history) => {
        
            const moves = history.map(h => h.move);

            return validator.getFullPGN(StartPositionFEN, moves);

        });
    }
}
