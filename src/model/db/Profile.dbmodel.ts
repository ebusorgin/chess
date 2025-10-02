import { Column, Entity, Index, PrimaryGeneratedColumn, Unique } from "typeorm";
import { IProfile, IProfileSetting } from "../../types/model/Profile.model";
import { BigIntTransformer, BooleanTransformer } from "../helpers/Transformers";

@Entity({ name: 'profiles' })
@Index('IDX_PROFILE_USER_ID', ['userId'])
@Index('IDX_PROFILE_NAME', ['displayName'])
@Index('IDX_PROFILE_COUNTRY', ['country'])
export class DbProfile implements IProfile {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_PROFILE_ENTRY_ID'
    })
    id!: number
    
    @Column('bigint', BigIntTransformer)
    userId!: number;

    @Column('varchar', { length: 64 })
    displayName!: string;

    @Column('varchar', { length: 256, default: '' })
    bio!: string;

    @Column('varchar', { length: 512, default: '' })
    avatar!: string;

    @Column('varchar', { length: 8, default: '' })
    country!: string;

    @Column('int', {...BooleanTransformer, default: 0 })
    hidden!: boolean

}

@Entity({ name: 'profile_settings' })
@Index('IDX_PROFILE_SETTING_USERID', ['userId'])
@Index('IDX_PROFILE_SETTING_NAME', ['name'])
@Unique('IDX_USER_PROFILE_SETTING', ['userId', 'name'])
export class DbProfileSetting
implements IProfileSetting {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_PROFILE_SETTING_ID'
    })
    id?: number

    @Column('bigint', BigIntTransformer)
    userId!: number;

    @Column('varchar', { length: 128 })
    name!: string;

    @Column('varchar', { length: 256 })
    value!: string;

}