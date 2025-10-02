import {Chess} from "chess-js";
import { UCItoSANmove } from "./Notations.helpers";
import {WrongMoveError} from "../../../types/errors/WrongMove.errors";

export class ExtendedChessValidator extends Chess {

    public countMovesUntilDraw(historyFens: string[]): [number, string] {
        const movesLeft: [number, string][] = [];

        const positionCounts: Record<string, number> = {};
        historyFens.forEach(fen => {
            const trimmedFen = fen.split(' ').slice(0,4).join(' ');
            positionCounts[trimmedFen] = (positionCounts[trimmedFen] || 0) + 1;
        });

        const currentPosition = historyFens[historyFens.length - 1].split(' ').slice(0,4).join(' ');
        const repeats = positionCounts[currentPosition] || 1;

        if (repeats === 2) {
            movesLeft.push([1, 'auto_draw_repetition']);
        }

        const halfMovesCount = parseInt(this.fen().split(' ')[4]);
        const halfMovesLeft = 100 - halfMovesCount;
        if (halfMovesLeft <= 100) {
            movesLeft.push([Math.ceil(halfMovesLeft / 2), 'auto_draw_50moves']);
        }

        movesLeft.sort((a, b) => a[0] - b[0]);

        return movesLeft.length > 0 ? movesLeft[0] : [-1, 'none'];
    }
    public getFullPGN(startFen: string, history: string[]): string {
        this.load(startFen);

        history.map(move => {
            this.move(UCItoSANmove(this.fen(), move));
        });

        const pgnText = `[Variant "Standard"]\r\n[FEN "${startFen}"]\r\n\r\n${this.pgn()}`;

        return pgnText.trim();
    }
    public validateMoveSequenceWithFen(
        moves: { move: string; result: string }[]
    ): void {
        this.reset();

        for (let i = 0; i < moves.length; i++) {
            const { move, result } = moves[i];

            const sanMove = UCItoSANmove(this.fen(), move);
            const moveResult = this.move(sanMove);

            if (!moveResult) {
                throw new WrongMoveError(`Invalid move at index ${i}: "${move}" (SAN: "${sanMove}")`);
            }

            const currentFen = this.fen();
            if (currentFen !== result) {
                throw new WrongMoveError(
                    `FEN mismatch at move ${i} (${move}):\nExpected: ${result}\nActual:   ${currentFen}`
                );
            }
        }
    }

}
