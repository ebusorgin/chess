import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { INotificationToken } from "../../types/model/NotificationToken.model";
import { BigIntTransformer } from "../helpers/Transformers";
import { NOTIFICATION_TOKEN_LENGTH_LIMIT, NOTIFICATION_TOKEN_TYPE_CHARLIMIT } from "../../constants/NotificationTokens.constrants";

@Entity({ name: 'notification_tokens' })
@Index('IDX_NOTIFICATION_TOKEN_OWNER', ['userId'])
@Index('IDX_NOTIFICATION_TOKEN_TYPE', ['type'])
@Index('IDX_NOTIFICATION_TOKEN_VALUE', ['value'], { fulltext: true }) // for token invalidation query against a list of tokens
@Index('IDX_NOTIFICATION_TOKEN_DEVICE_FINGERPRINT', ['dev'], { fulltext: true })
@Index('IDX_NOTIFICATION_TOKEN_UPDATE', ['updatedAt'])
export class DbNotificationToken
implements INotificationToken {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_NOTIFICATION_TOKEN_IDX'
    })
    id?: number

    @Column('int', BigIntTransformer)
    userId!: number;

    @Column('varchar', { length: NOTIFICATION_TOKEN_TYPE_CHARLIMIT })
    type!: string;

    @Column('varchar', { length: NOTIFICATION_TOKEN_LENGTH_LIMIT })
    value!: string;

    @Column('varchar', { length: 1024, default: '' })
    dev!: string;

    @Column('varchar', { length: 32, default: '' })
    platform!: string;

    @Column('bigint', { ...BigIntTransformer, default: 0 })
    updatedAt!: number;

}