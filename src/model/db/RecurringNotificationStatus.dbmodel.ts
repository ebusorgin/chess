import { Column, Entity, Index, PrimaryGeneratedColumn, Unique } from "typeorm";
import { BigIntTransformer } from "../helpers/Transformers";
import { IRecurringNotificationStatus } from "../../types/model/notifications/ScheduledNotification.model";


@Entity('recurring_notifications')
@Index('IDX_NOTIFICATION_TOKEN_RECEIVER', ['userId'])
@Index('IDX_NOTIFICATION_LAST_RUN', ['last_run'])
@Unique('UNIQUE_NOTIFICATION_RECV_HANDLER', ['userId', 'handler'])
export class DbRecurringNotificationStatus 
implements IRecurringNotificationStatus {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_RECURRING_NOTIFICATION_STATUS_IDX'
    })
    id?: number

    @Column('bigint', BigIntTransformer)
    userId!: number;

    @Column('varchar', { length: 64 })
    handler!: string;

    @Column('bigint', BigIntTransformer)
    last_run!: number;

    @Column('int')
    relative_tz_offset!: number;

}