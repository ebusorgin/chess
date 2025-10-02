import { Column, Entity, Index, PrimaryGeneratedColumn, Unique } from "typeorm";
import { IMetricsPeriodic } from "../../types/model/Metrics.model";
import { BigIntTransformer } from "../helpers/Transformers";


@Entity({ name: 'metrics' })
@Index('IDX_METRICS_TYPE_PERIODIC', ['type', 'period'])
@Unique('UNIQUE_METRICS_TYPE_SUBJECT_PERIOD', ['type', 'subject', 'period'])
export class DbAppMetrics implements IMetricsPeriodic {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_METRICS_ENTRY_ID'
    })
    id!: number;

    @Column('varchar', { length: 512 })
    type!: string;

    @Column('varchar', { length: 512 })
    subject!: string;

    @Column('bigint', { ...BigIntTransformer, default: 0 })
    value!: number;

    @Column('bigint', BigIntTransformer)
    period!: number;

}