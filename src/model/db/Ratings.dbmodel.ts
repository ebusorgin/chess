import { Column, Entity, Index, PrimaryGeneratedColumn, Unique } from "typeorm";
import { IRatingEntry, IRatingStatRecord } from "../../types/model/Ratings.model";
import { BigIntTransformer } from "../helpers/Transformers";
import { ChessGameMode } from "../../types/model/ChessGame.model";

@Entity({ name: 'ratings' })
@Index('IDX_RATING_ENTRY_USERID', ['userId'])
@Index('IDX_RATING_ENTRY_MODE', ['mode'])
@Unique('IDX_RATING_ENTRY_USER_MODE', ['userId', 'mode'])
@Index('IDX_RATING_ENTRY_VALUE', ['value'])
export class DbRatingEntry implements IRatingEntry {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_RATING_ENTRY_ID'
    })
    id!: number

    @Column('bigint', BigIntTransformer)
    userId!: number;

    @Column('varchar', { length: 32 })
    mode!: ChessGameMode;

    @Column('bigint', BigIntTransformer)
    value!: number;

}

@Entity({ name: 'rating_stats' })
@Unique('IDX_RATING_SHIFT_STAT_PERIOD', ['userId', 'mode', 'period'])
@Index('IDX_RATING_SHIFT_STAT_USERID', ['userId'])
export class DbRatingShiftStatRecord 
implements IRatingStatRecord {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_RATING_SHIFT_ENTRY_ID'
    })
    id!: number

    @Column('bigint', BigIntTransformer)
    userId!: number

    @Column('varchar', { length: 32 })
    mode!: ChessGameMode

    @Column('bigint', BigIntTransformer)
    value!: number

    @Column('bigint', BigIntTransformer)
    period!: number

}