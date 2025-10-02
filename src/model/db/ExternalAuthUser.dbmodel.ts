import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { BigIntTransformer, BooleanTransformer } from "../helpers/Transformers";


@Entity({ name: 'auth_users' })
@Index('IDX_EXTERNAL_AUTH_USER_UID', ['uid'])
@Index('IDX_EXTERNAL_AUTH_USER_ID', ['userId'])
@Index('IDX_EXTERNAL_AUTH_USER_DELETED', ['deleted'])
@Index('IDX_EXTERNAL_AUTH_PROVIDER', ['auth_provider'])
@Index('IDX_EXTERNAL_AUTH_USER_EMAIL', ['email'], { fulltext: true })
export class DbExternalAuthUser {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_EXTERNAL_AUTH_ENTRY_ID'
    })
    id!: number

    @Column('varchar', { length: 64 })
    uid!: string

    @Column('bigint', BigIntTransformer)
    userId!: number

    @Column('varchar', { length: 32 })
    auth_type!: string

    @Column('varchar', { length: 64, default: '' })
    auth_provider!: string

    @Column('varchar', { length: 256, default: '' })
    email!: string

    @Column('int', { ...BooleanTransformer, default: 0 })
    deleted!: boolean

}