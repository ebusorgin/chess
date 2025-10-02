import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { BigIntTransformer } from "../helpers/Transformers";


@Entity({ name: 'app_notifications' })
@Index('IDX_APP_NOTIFICATION_RECEIVER_ID', ['userId'])
@Index('IDX_APP_NOTIFICATION_RECEIVER_SUBJECT', ['userId', 'type', 'subject_id'])
@Index('IDX_APP_NOTIFICATION_RECEIVER_MESSAGE_TYPE', ['userId', 'type'])
@Index('IDX_APP_NOTIFICATION_RECEIVER_IAT', ['userId', 'iat'])
export class DbAppNotification {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_APP_NOTIFICATION_ID'
    })
    id!: number
    
    @Column('bigint', BigIntTransformer)
    userId!: number

    @Column('bigint', { ...BigIntTransformer, default: 0 })
    subject_id!: number

    @Column('varchar', { length: 128 })
    type!: string

    @Column('bigint', BigIntTransformer)
    iat!: number

    @Column('text')
    data!: string

}