import { In } from "typeorm";
import { DbProfileSetting } from "../../model/db/Profile.dbmodel";
import { IProfileSetting } from "../../types/model/Profile.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { validateSafeSQLParam } from "../../model/helpers/Validators";
import { PROFILE_SETTING_NAME_LIMIT, PROFILE_SETTING_VALUE_LIMIT, PROFILE_SETTINGS_PER_BULK_UPDATE_LIMIT } from "../../constants/ProfileSettiings.constants";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";

export class ProfileSettingsFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbProfileSetting])
    }

    async getAll(userId: number): Promise<Omit<IProfileSetting, 'userId'>[]>{

        return (await this.db.getMany(DbProfileSetting, { where: { userId } }))
            .map(({ name, value }) => ({ name, value }))

    }

    async getSetting(userId: number, name: string) {
        return await this.db.getOne(DbProfileSetting, { where: { userId, name }})
    }

    async upsertSettings(userId: number, settings: Omit<IProfileSetting, 'userId'>[]){

        if(settings.length > PROFILE_SETTINGS_PER_BULK_UPDATE_LIMIT)
            throw new Error(`Exceeded profile settins bulk update limit of ${PROFILE_SETTINGS_PER_BULK_UPDATE_LIMIT} rows per request`)

        settings.map(s => {
            if(typeof(s.name) != 'string' || typeof(s.value) != 'string')
                throw new InvalidParameterError('Profile settings must have both `name` and `value` fields of string type')
            if(!validateSafeSQLParam(s.name) || !validateSafeSQLParam(s.value))
                throw new InvalidParameterError(`Forbidden characters detected in profile setting ${s.name}:${s.value}`)
            if(s.name.length > PROFILE_SETTING_NAME_LIMIT)
                throw new InvalidParameterError('Profile setting name exceeded limit of '+PROFILE_SETTING_NAME_LIMIT+' characters')
            if(s.value.length > PROFILE_SETTING_VALUE_LIMIT)
                throw new InvalidParameterError('Profile setting value exceeded limit of '+PROFILE_SETTING_VALUE_LIMIT+' characters')
        })

        const existing = await this.db.getMany(DbProfileSetting, { where: { userId, name: In(
                settings.map(s => s.name)
            ) } })

        existing.map(es => es.value = settings.find(s => s.name == es.name)!.value.toString())
        const insert = settings.filter(s => !existing.find(es => es.name == s.name))
        existing.push(...(insert.map(s => ({...s, userId}))))

        await Promise.all(
            existing.map(async s => await this.db.upsert(DbProfileSetting, s, { userId: true, name: true }))
        )

        return settings as IProfileSetting[]

    }

    async removeSettings(userId: number, names: string[]) {

        await this.db.delete(DbProfileSetting, { name: In(names), userId })

    }

    async flushSettings(userId: number) {

        await this.db.delete(DbProfileSetting, { userId })

    }

}