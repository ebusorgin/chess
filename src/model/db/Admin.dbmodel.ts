import {Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn} from "typeorm";
import { BigIntTransformer, BooleanTransformer } from "../helpers/Transformers";

@Entity({ name: 'admins' })
@Index('IDX_ADMIN_CREATED_AT', ['createdAt'])
@Index('IDX_ADMIN_ROLE', ['role'])
export class DbAdmin {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_ADMIN_ENTRY_ID'
    })
    id!: number;

    @Column('varchar', { length: 100, unique: true })
    username!: string;

    @Column('varchar', { length: 255, name: 'password_hash' })
    passwordHash!: string;

    @Column('jsonb', { default: '{}' })
    options!: Record<string, any>;

    @Column('varchar', { length: 50, default: 'VIEWER' })
    role!: 'VIEWER' | 'EDITOR' | 'ADMIN';

    @Column('timestamptz', { default: () => 'CURRENT_TIMESTAMP', name: 'created_at' })
    createdAt!: Date;

    @Column('timestamptz', { default: () => 'CURRENT_TIMESTAMP', name: 'updated_at' })
    updatedAt!: Date;
}


@Entity({ name: "admin_events_log" })
@Index('IDX_ADMIN_EVENTS_LOG_ADMIN_ID', ['adminId'])
export class AdminEventsLog {
    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_ADMIN_EVENTS_LOG_ID'
    })
    id!: number;

    @Column({ name: "admin_id", type: "integer" })
    adminId!: number;

    @Column("varchar", { length: 255 })
    type!: string;

    @Column("jsonb", { default: () => "'{}'::jsonb" })
    event!: Record<string, any>;

    @Column("inet")
    ip!: string;

    @Column("text")
    browser!: string;

    @CreateDateColumn({ type: "timestamptz", name: "created_at", default: () => "NOW()" })
    createdAt!: Date;
}