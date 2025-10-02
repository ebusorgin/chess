import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { IUser } from "../../types/model/User.model";
import { BigIntTransformer, BooleanTransformer } from "../helpers/Transformers";

@Entity({ name: 'users' })
@Index('IDX_USER_CREATED_AT', ['createdAt'])
@Index('IDX_USER_LAST_ONLINE', ['lastOnline'])
@Index('IDX_USER_IS_ONLINE', ['isOnline'])
export class DbUser implements IUser {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_USER_ENTRY_ID'
    })
    id!: number

    @Column('bigint', BigIntTransformer)
    createdAt!: number;

    @Column('bigint', {...BigIntTransformer, default: 0 })
    lastOnline!: number;

    @Column('int', {...BooleanTransformer, default: 0})
    isOnline!: boolean;

}