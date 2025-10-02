import { Column, Entity, Index, PrimaryGeneratedColumn, Unique } from "typeorm";
import { IRestrictionInitiatorWhitelistEntry, IUserRestriction } from "../../types/model/UserRestrictions.model";
import { BigIntTransformer } from "../helpers/Transformers";

@Entity({ name: 'user_restrictions' })
@Unique('UQ_USER_RESTRICTION_TAGET_TYPE', ['type', 'applied_to', 'target'])
@Index('IDX_USER_RESTRICTION_ISSUED_AT', ['iat'])
@Index('IDX_USER_RESTRICTION_EXPIRY', ['expiry'])
export class DbUserRestriction
implements IUserRestriction {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_USER_RESTRICTION_ENTRY'
    })
    id?: number;

    @Column('varchar', { length: 32 })
    type!: "ban" | "username_change" | "avatar_change" | "chat";

    @Column('varchar', { length: 16 })
    applied_to!: "user_id" | "ext_uid" | "ip";

    @Column('varchar', { length: 64 })
    target!: string;

    @Column('bigint', BigIntTransformer)
    iat!: number;

    @Column('bigint', BigIntTransformer)
    expiry!: number;

    @Column('varchar', { length: 64 })
    issued_by!: string;
 
}

@Entity({ name: 'restriction_initiators' })
@Index('IDX_USER_RESTRICTION_INITIATOR_USERID', ['userId'])
export class DbRestrictionInitiator
implements IRestrictionInitiatorWhitelistEntry {
    
    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_USER_RESTRICTION_INITIATOR'
    })
    id?: number;

    @Column('bigint', BigIntTransformer)
    userId!: number; 

}