import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { IChessGameMove } from "../../types/model/ChessGameMoves.model";
import { BigIntTransformer } from "../helpers/Transformers";
import { ChessGamePosition } from "../../types/model/ChessGame.model";

@Entity({ name: 'chess_moves' })
@Index('IDX_CHESS_MOVE_GAMEID', ['gameId'])
@Index('IDX_CHESS_MOVE_MADE_BY', ['by'])
@Index('IDX_CHESS_MOVE_ORDER_NUM', ['orderNum'])
@Index('IDX_CHESS_MOVE_TIMESTAMP', ['iat'])
export class DbChessMove
implements IChessGameMove {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_CHESS_MOVE_ENTRY_ID'
    })
    id?: number;

    @Column('bigint', BigIntTransformer)
    gameId!: number;

    @Column('varchar', { length: 8 })
    by!: ChessGamePosition;

    @Column('int', BigIntTransformer)
    orderNum!: number;

    @Column('varchar', { length: 128 })
    move!: string;

    @Column('varchar', { length: 256 })
    result!: string;

    @Column('bigint', BigIntTransformer)
    iat!: number;

}