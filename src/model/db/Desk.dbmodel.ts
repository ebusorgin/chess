import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { IDesk } from "../../types/model/Desk.model";
import { BigIntTransformer, BooleanTransformer } from "../helpers/Transformers";


@Entity({ name: 'desks' })
@Index('IDX_DESK_USER_ID', ['userId'])
@Index('IDX_DESK_ID', ['desk_id'])
@Index('IDX_ACTIVE_DESK', ['active'])
export class DbDesk implements IDesk {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_PLAYER_DESK'
    })
    id!: number

    @Column('bigint', BigIntTransformer)
    userId!: number;

    @Column('varchar', { length: 128 })
    desk_id!: string;

    @Column('bigint', BigIntTransformer)
    wins!: number;

    @Column('int', BooleanTransformer)
    active!: boolean;

}