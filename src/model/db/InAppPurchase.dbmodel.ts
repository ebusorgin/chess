import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { IIAPTransactionLogEntry, IInAppSubscription } from "../../types/model/InAppPurchase.model";
import { BigIntTransformer, BooleanTransformer } from "../helpers/Transformers";

@Entity({ name: 'purchases' })
@Index('IDX_INAPP_PURCHASE_USERID', ['app_user_id'])
@Index('IDX_INAPP_PURCHASE_TYPE', ['type'])
@Index('IDX_INAPP_PURCHASE_ISSUED_AT', ['iat'])
@Index('IDX_INAPP_PURCHASE_TRANSACTION_ID', ['purchase_id'])
export class DbInAppSubscription
implements IInAppSubscription {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_INAPP_PURCHASE_UID'
    })
    id?: number;

    @Column('varchar', { length: 128 })
    app_user_id!: string;

    @Column('varchar', { length: 128, nullable: true, default: null })
    alias!: string | null;

    @Column('varchar', { length: 128 })
    type!: string;

    @Column('varchar', { length: 128 })
    purchase_id!: string;

    @Column('int', BigIntTransformer)
    iat!: number;

    @Column('int', BigIntTransformer)
    expiry!: number;

    @Column('varchar', { length: 128, nullable: true })
    prev_user_id!: string | null;

    @Column('varchar', { length: 128, nullable: true, default: null })
    prev_user_alias!: string | null;

}

@Entity({ name: 'iap_events_log' })
@Index('IDX_IAP_EVENT_LOG_USERID', ['app_user_id'])
export class DbIAPTransactionLogEntry 
implements IIAPTransactionLogEntry {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_IAP_EVENTLOG_ENTRY_ID'
    })
    id?: number;

    @Column('varchar', { length: 128 })
    app_user_id!: string;

    @Column('varchar', { length: 128, nullable: true, default: null })
    alias!: string | null;

    @Column('varchar', { length: 128 })
    event_type!: string;

    @Column('varchar', { length: 128 })
    event_id!: string;

    @Column('bigint', BigIntTransformer)
    iat!: number;

}

@Entity({ name: 'iap_transfers' })
@Index('IDX_IAP_TRANSFER_FROM', ['from_user_id'])
@Index('IDX_IAP_TRANSFER_TO', ['to_user_id'])
@Index('IDX_IAP_TRANSFER_RESOLVED', ['resolved_to_user_id'])
@Index('IDX_IAP_TRANSFER_EXECUTION_TRIGGER', ['exec'])
export class DbIapTransfer {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_IAP_TRANSFER_ID'
    })
    id?: number;

    @Column('varchar', { length: 128 })
    from_user_id!: string;

    @Column('varchar', { length: 128 })
    to_user_id!: string;

    @Column('varchar', { length: 128, default: '' })
    resolved_to_user_id!: string;

    @Column('varchar', { length: 128 })
    purchase_id!: string;

    @Column('int', {...BigIntTransformer, default: 0 })
    exec!: number;

    @Column('bigint', BigIntTransformer)
    iat!: number;

}