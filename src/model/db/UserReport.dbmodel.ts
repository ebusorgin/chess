import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { IUserReport } from "../../types/model/UserReports.model";
import { BigIntTransformer } from "../helpers/Transformers";
import { USER_REPORT_MAX_METADATA_LEN, USER_REPORT_MAX_SUBJECT_LEN, USER_REPORT_MAX_TYPE_LEN } from "../../constants/UserReports.constants";

@Entity({ name: 'user_reports' })
@Index('IDX_USER_REPORT_ISSUER', ['from'])
@Index('IDX_USER_REPORT_TYPE', ['type'])
@Index('IDX_USER_REPORT_SUBJECT', ['subject'])
@Index('IDX_USER_REPORT_SUBJECT_ID', ['subject_id'])
@Index('IDX_USER_REPORT_ISSUED_AT', ['iat'])
export class DbUserReport implements IUserReport {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_USER_REPORT_ID'
    })
    id!: number

    @Column('bigint', BigIntTransformer)
    from!: number;

    @Column('varchar', { length: USER_REPORT_MAX_TYPE_LEN })
    type!: string;

    @Column('varchar', { length: USER_REPORT_MAX_SUBJECT_LEN })
    subject!: string;

    @Column('bigint', BigIntTransformer)
    subject_id!: number;

    @Column('text')
    message!: string;

    @Column('varchar', { length: USER_REPORT_MAX_METADATA_LEN, default: '' })
    meta!: string;

    @Column('bigint', BigIntTransformer)
    iat!: number;

    @Column('varchar', { length: 1024, default: '' })
    tags!: string;

}