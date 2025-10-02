import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { IChessGameInvitation } from "../../types/model/GameInvites.model";
import { BigIntTransformer } from "../helpers/Transformers";
import { ChessGameMode, ChessGamePosition } from "../../types/model/ChessGame.model";

@Entity({ name: 'chess_game_invites' })
@Index('IDX_CHESS_GAME_INVITE_ISSUER', ['issuer'])
@Index('IDX_CHESS_GAME_INVITE_RECIPIENT', ['recipient'])
@Index('IDX_CHESS_GAME_INVITE_IAT', ['iat'])
export class DbChessGameInvitation
implements IChessGameInvitation {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_CHESS_GAME_INVITE_ID'
    })
    id!: number

    @Column('bigint', BigIntTransformer)
    issuer!: number;

    @Column('varchar', { length: 8 })
    playside!: ChessGamePosition;

    @Column('bigint', BigIntTransformer)
    iat!: number;

    @Column('varchar', { length: 32 })
    mode!: ChessGameMode;

    @Column('bigint', { ...BigIntTransformer, default: 0 })
    recipient!: number;

    @Column('bigint', { ...BigIntTransformer, nullable: true })
    accepted_by!: number | null;

    @Column('bigint', { ...BigIntTransformer, nullable: true })
    rejected_by!: number | null;

    @Column('bigint', { ...BigIntTransformer, nullable: true })
    gameId!: number | null;

}