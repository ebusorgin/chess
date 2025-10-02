import { adjectives, animals, colors, names, uniqueNamesGenerator } from "unique-names-generator";
import { DbProfile } from "../../model/db/Profile.dbmodel";
import { IProfile } from "../../types/model/Profile.model";
import {ILike, In, Not, Raw} from "typeorm";
import { validateSafeSQLParam } from "../../model/helpers/Validators";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import {
    API_FIND_PROFILE_MAX_LIST_LEN,
    PROFILE_DISPLAY_NAME_MAX_LENGTH,
    PROFILE_DISPLAY_NAME_MIN_LENGTH
} from "../../constants/Profiles.constants";
import { AlreadyExistsError } from "../../types/errors/Idempotence.errors";

export class ProfilesFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbProfile])
    }

    async createProfile(defaults: IProfile) {

        const profile = new DbProfile()
        Object.assign(profile, defaults)
        await this.db.save(DbProfile, profile)
        return profile

    }

    async getUserProfile(userId: number) : Promise<DbProfile> {

        let profile = await this.db.getOne(DbProfile, { where: { userId } })

        if(!profile) return await this.createProfile(this.getProfileDefaults(userId))

        return profile;

    }

    async getProfiles(userIds: number[], withHidden: boolean = false) {

        return await this.db.getMany(DbProfile, { where: { userId: In(userIds), hidden: withHidden ? undefined : false }})

    }

    public getProfileDefaults(userId: number) : IProfile {

        return {
            userId,
            displayName: this.getRandomDisplayName(),
            avatar: '', country: '', bio: '', hidden: false
        }

    }

    async countProfilesByName(displayName: string, exceptUserId: number = 0) {

        if(!validateSafeSQLParam(displayName))
            throw new InvalidParameterError('Provided `displayName` contains forbidden characters')

        return await this.db.count(DbProfile, { where: {
            displayName: ILike(`%${displayName}%`),
            userId: Not(exceptUserId),
            hidden: false
        }})

    }

    async findProfileByName(displayName: string, page: number, limit: number, exceptUserId: number = 0){

        if(!validateSafeSQLParam(displayName))
            throw new InvalidParameterError('Provided `displayName` contains forbidden characters')

        if(limit > API_FIND_PROFILE_MAX_LIST_LEN || limit < 1)
            throw new InvalidParameterError('Provided `limit` parameter is not valid: expected value between 1 and '+API_FIND_PROFILE_MAX_LIST_LEN)

        return await this.db.getMany(DbProfile, { where: {
            displayName: ILike(`%${displayName}%`),
            userId: Not(exceptUserId),
            hidden: false
        }, take: limit, skip: limit * page })

    }

    trimLineBreaks(profile: Partial<IProfile>){
        for(let field of ['displayName', 'country', 'bio'] as (keyof IProfile)[]) {
            if(Object.hasOwn(profile, field)) {
                const trim = (profile[field] as string).replaceAll(/\r|\n|\<br\s*(\/)?\>/g, '').trim()
                //@ts-ignore
                profile[field] = trim
            }
        }
    }

    filterDisplayNameForbiddenCharacters(displayName: string) {

        return displayName.replace(/\p{Extended_Pictographic}/gum, '')

    }

    checkValidStrFields(profile: Partial<IProfile>){

        for(let field of ['displayName', 'country', 'bio'] as (keyof IProfile)[]) {
            if(Object.hasOwn(profile, field)) {
                // check for invalid characters
                if(typeof(profile[field]) != 'string')
                    throw new InvalidParameterError('Provided `'+field+'` value must be a string')
                if(!validateSafeSQLParam(profile[field]! as string))
                    throw new InvalidParameterError('Provided `'+field+'` contains forbidden characters');

            }
        }

    }

    async checkDisplayNameUnique(displayName: string, userId: number) {
        if (displayName.length < PROFILE_DISPLAY_NAME_MIN_LENGTH)
            throw new InvalidParameterError(
                'Invalid displayName provided: "' + displayName +
                '"; Expected to be at least ' + PROFILE_DISPLAY_NAME_MIN_LENGTH + ' characters long.'
            );

        if (displayName.length > PROFILE_DISPLAY_NAME_MAX_LENGTH) {
            displayName = displayName.slice(0, PROFILE_DISPLAY_NAME_MAX_LENGTH);
        }

        const count = await this.db.count(DbProfile, {
            where: {
                displayName: Raw(alias => `LOWER(${alias}) = LOWER(:displayName)`, { displayName }),
                userId: Not(userId),
                hidden: false
            }
        });

        if (count)
            throw new AlreadyExistsError(
                'Username "' + displayName + '" already exists.'
            );
    }


    async editProfile(userId: number, profileData: Partial<IProfile>) {

        profileData.userId = userId

        this.checkValidStrFields(profileData)
        this.trimLineBreaks(profileData)

        if(typeof(profileData.displayName) == 'string') {
            
            profileData.displayName = this.filterDisplayNameForbiddenCharacters(profileData.displayName)
            await this.checkDisplayNameUnique(profileData.displayName, userId)
        }

        const profile = await this.getUserProfile(userId)
        Object.assign(profile, profileData)
        return await this.db.save(DbProfile, profile)

    }

    async deleteProfile(userId: number) {

        await this.db.delete(DbProfile, { userId })

    }

    async hideProfile(userId: number) {

        await this.db.updateMany(DbProfile, { hidden: true }, { userId })

    }

    getRandomDisplayName() {

        return uniqueNamesGenerator({
            dictionaries: [
                Math.random() < 0.5 ? adjectives : colors, 
                Math.random() < 0.5 ? animals : names 
            ],
            length: 2,
            separator: '',
            style: 'capital'
        });

    }

    async editPofileName(userId: number, displayName: string) {
        if (!validateSafeSQLParam(displayName))
            throw new InvalidParameterError('Provided `displayName` contains forbidden characters')

        displayName = this.filterDisplayNameForbiddenCharacters(displayName)
        await this.checkDisplayNameUnique(displayName, userId)

        const profile = await this.getUserProfile(userId)
        profile.displayName = displayName
        return await this.db.save(DbProfile, profile)
    }

}
