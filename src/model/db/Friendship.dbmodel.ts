import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { IFriendship } from "../../types/model/Friendships.model";
import { BigIntTransformer } from "../helpers/Transformers";

@Entity({ name: 'friendships' })
@Index('IDX_FRIENDSHIP_INITIATOR', ['userId'])
@Index('IDX_FRIENDSHIP_APPROVER', ['with'])
@Index('IDX_FRIENDSHIP_CREATED_AT', ['createdAt'])
export class DbFriendship implements IFriendship {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_FRIENDSHIP_ENTRY_ID'
    })
    id!: number

    @Column('bigint', BigIntTransformer)
    userId!: number;

    @Column('bigint', BigIntTransformer)
    with!: number;

    @Column('bigint', BigIntTransformer)
    createdAt!: number;

}