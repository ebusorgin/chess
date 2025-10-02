import { Column, Entity, Index, PrimaryGeneratedColumn, Unique } from "typeorm";
import { IAchievementProgressEntry } from "../../types/model/Achievements.model";
import { BigIntTransformer, BooleanTransformer } from "../helpers/Transformers";

@Entity({ name: 'achievements' })
@Index('IDX_ACHIEVEMENT_OWNER', ['userId'])
@Unique('UQ_USER_ACHIEVEMENT_GOAL', ['userId', 'achievement_id', 'goal'])
export class DbAchievementProgress
implements IAchievementProgressEntry {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_ACHIEVEMENT_PROGRESS_ENTRY_ID'
    })
    id!: number;

    @Column('bigint', BigIntTransformer)
    userId!: number;

    @Column('bigint', BigIntTransformer)
    achievement_id!: number;

    @Column('bigint', BigIntTransformer)
    value!: number;

    @Column('bigint', BigIntTransformer)
    goal!: number;

    @Column('int', BooleanTransformer)
    unlocked!: boolean;

    @Column('int', { ...BigIntTransformer, default: Date.now() })
    updatedAt!: number;

}