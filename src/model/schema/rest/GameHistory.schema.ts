import { ApiProperty } from "@nestjs/swagger";
import { ChessGameMode } from "../../../types/model/ChessGame.model";
import { GenericAPISuccessResponse } from "./Generic.schema";
import { IChessGameImportedMove } from "../../../types/model/ChessGameMoves.model";


class APIGameHistoryInputMoveSchema
implements IChessGameImportedMove {

    @ApiProperty({
        type: String,
        description: 'Move notation (UCI)',
        example: 'e2e4'
    })
    move!: string

    @ApiProperty({
        type: String,
        description: 'Result FEN string after this move',
        example: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    })
    result!: string

}

export class APIGameHistoryImportRequest {

    @ApiProperty({
        type: String,
        description: 'Game mode (e.g. `ai`)',
        example: 'ai'
    })
    mode!: ChessGameMode;

    @ApiProperty({
        type: String,
        enum: ['w', 'b'],
        description: 'Color the user played as: "w" (white) or "b" (black)',
        example: 'w'
    })
    color!: 'w' | 'b';

    @ApiProperty({
        type: Number,
        description: 'AI rating level (e.g. 0-10)',
        example: 5,
        minimum: 0,
        maximum: 10
    })
    rating!: number;

    @ApiProperty({
        type: [APIGameHistoryInputMoveSchema],
        description: 'List of moves in strict moving order',
        isArray: true,
        example: [
            { move: 'e2e4', result: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1' },
            { move: 'e7e5', result: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2' }
        ]
    })
    moves!: APIGameHistoryInputMoveSchema[];

}

export class APIGameHistoryImportResponse extends GenericAPISuccessResponse {
    @ApiProperty({
        type: Number,
        description: 'ID of the created game',
        example: 1234
    })
    id!: number;
}