import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { IFriendRequest } from "../../types/model/Friendships.model";
import { BigIntTransformer } from "../helpers/Transformers";

@Entity({ name: 'friend_requests' })
@Index('IDX_FRIEND_REQUST_SENDER', ['from'])
@Index('IDX_FRIEND_REQUEST_RECEIVER', ['to'])
@Index('IDX_FRIEND_REQUEST_ISSUED_AT', ['iat'])
export class DbFriendRequest implements IFriendRequest {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_FRIEND_REQUEST_ENTRY_ID'
    })
    id!: number

    @Column('bigint', BigIntTransformer)
    from!: number

    @Column('bigint', BigIntTransformer)
    to!: number

    @Column('bigint', BigIntTransformer)
    iat!: number

}