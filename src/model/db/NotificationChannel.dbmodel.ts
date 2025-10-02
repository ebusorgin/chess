import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";
import { INotificationChannel } from "../../types/model/NotificationChannel.model";
import { BigIntTransformer } from "../helpers/Transformers";


@Entity({ name: 'notification_channels' })
export class DbNotificationChannel
implements INotificationChannel {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_NOTIFICATION_CHANNEL_UID'
    })
    id!: number

    @Column('varchar', { length: 64 })
    type!: string

    @Column('varchar', { length: 1024 })
    channelId!: string;

    @Column('varchar', { length: 32 })
    mode!: string;

    @Column('bigint', BigIntTransformer)
    createdAt!: number;

}