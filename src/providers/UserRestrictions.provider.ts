import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { UserRestrictionsFactory } from "./factory/UserRestrictions.factory";
import { RestrictionInitiatorsFactory } from "./factory/RestrictionInitiators.factory";
import { IUserRestriction, SupportedUserRestrictionTypes, UserRestrictionAppliedTo, UserRestrictionType } from "../types/model/UserRestrictions.model";
import { IUserReport } from "../types/model/UserReports.model";
import { ExternalUserAuthFactory } from "./factory/ExternalAuth.factory";
import { ProfilesFactory } from "./factory/Profiles.factory";
import { AUTO_RESTRICTION_ON_REPORT, AUTO_RESTRICTION_ON_REPORT_TYPES } from "../constants/UserReports.constants";
import { CacheClient } from "../modules/CacheClient.module";
import { AccessBlockedError } from "../types/errors/Access.errors";

const getRestrictionCacheEntryKey = (applied_to: UserRestrictionAppliedTo, target: string, type: UserRestrictionType) =>
    'restriction:'+applied_to+':'+target+':'+type

const USER_RESTRICTION_CACHE_TTL = 300 // 5 minutes

@Injectable()
export class UserRestrictionsProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private restrictions: UserRestrictionsFactory
    private initiators: RestrictionInitiatorsFactory
    private ext: ExternalUserAuthFactory
    private profiles: ProfilesFactory
    private cache: CacheClient

    constructor(){
        this.restrictions = new UserRestrictionsFactory()
        this.initiators = new RestrictionInitiatorsFactory()
        this.ext = new ExternalUserAuthFactory()
        this.profiles = new ProfilesFactory()
        this.cache = new CacheClient()
    }

    async onApplicationBootstrap() {
        await this.restrictions.init()
        await this.initiators.init()
        await this.ext.init()
        await this.profiles.init()
    }

    async onApplicationShutdown(signal?: string) {
        await this.restrictions.destroy()
        await this.initiators.destroy()
        await this.ext.destroy()
        await this.profiles.destroy()
    }

    async addUserRestriction(
        type: UserRestrictionType,
        applied_to: UserRestrictionAppliedTo,
        target: string,
        expiry: number,
        issued_by: string = 'system'
    ) {

        const restriction = await this.restrictions.addUserRestriction(type, applied_to, target, expiry, issued_by)
        await this.cache.set<IUserRestriction>(getRestrictionCacheEntryKey(applied_to, target, type), restriction, USER_RESTRICTION_CACHE_TTL)
        return restriction

    }

    async removeRestrictions(
        applied_to: UserRestrictionAppliedTo,
        target: string,
        type?: UserRestrictionType[]
    ) {

        await this.cache.mdel(
            (type || SupportedUserRestrictionTypes).map(type =>
                getRestrictionCacheEntryKey(applied_to, target, type)
            )
        )
        return await this.restrictions.removeRestrictions(applied_to, target, type)

    }
    async removeRestrictionById(id: number) {

        return await this.restrictions.removeRestrictionById(id)

    }

    async addInitiator(userId: number) {

        return await this.initiators.addRestrictionInitiatorPermit(userId)

    }

    async removeInitiator(userId: number) {

        return await this.initiators.removeRestrictionInitiatorPermit(userId)

    }

    async verifyUserNotBanned(userId: number) {

        const banned = await this.hasUserScopeRestriction(userId, 'ban')

        if(banned) {
            await this.produceRestrictionSignal(userId, 'ban')
            throw new AccessBlockedError('User is banned')
        }

    }

    async hasUserScopeRestriction(userId: number, type: UserRestrictionType) {

        const userIdRest = await this.hasRestriction('user_id', userId.toString(), type)
        if(userIdRest) return true

        const cachedExtUidRest = await this.cache.get<IUserRestriction | null>(getRestrictionCacheEntryKey('ext_uid', userId.toString(), type))
        if(cachedExtUidRest || cachedExtUidRest === null) return !!cachedExtUidRest

        const extUser = await this.ext.getByUserId(userId)
        if(!extUser) return false

        const extUidRest = await this.hasRestriction('ext_uid', extUser.uid, type)
        if(extUidRest) return true

        return false
        
    }

    async hasRestriction(
        applied_to: UserRestrictionAppliedTo,
        target: string,
        type: UserRestrictionType
    ) {

        const cached = await this.cache.get<IUserRestriction>(getRestrictionCacheEntryKey(applied_to, target, type))
        if(cached || cached === null) return !!cached

        const restriction =  await this.restrictions.getRestriction(applied_to, target, type)
        await this.cache.set<IUserRestriction | null>(
            getRestrictionCacheEntryKey(applied_to, target, type), restriction, USER_RESTRICTION_CACHE_TTL
        )

        if(!restriction) return false
        else return true

    }

    async hasInitiatorPermit(userId: number) {

        return await this.initiators.hasInitiatorPermit(userId)

    }

    private async applyRestrictions(
        type: UserRestrictionType,
        userId: number,
        targets: UserRestrictionAppliedTo[],
        period: number,
        issued_by: string = 'system'
    ){

        for(let target_type of targets) {
            let target: string
            switch(target_type) {
                case 'user_id' : target = userId.toString(); break
                case 'ext_uid' : target = (
                    (await this.ext.getByUserId(userId)) || { uid: userId.toString() }
                ).uid; break
                default:
                    throw new Error('Unsupported restriction target type: '+target_type)
            }
            await this.addUserRestriction(type, target_type, target, Date.now() + period, issued_by)
        }

    }

    private async applyAvatarChangeRestriction(
        userId: number,
        targets: UserRestrictionAppliedTo[],
        period: number,
        issued_by: string = 'system'
    ) {

        await this.profiles.editProfile(userId, { avatar: '' })

        // use direct cache del call to flush profile cache instead of using ProfileDataProvider dependency
        await this.cache.del('profile:'+userId)

        await this.applyRestrictions('avatar_change', userId, targets, period, issued_by)

    }

    private async applyBanRestriction(
        userId: number,
        targets: UserRestrictionAppliedTo[],
        period: number,
        issued_by: string = 'system'
    ) {

        await this.applyRestrictions('ban', userId, targets, period, issued_by)

        await this.produceRestrictionSignal(userId, 'ban')

    }

    async produceRestrictionSignal(userId: number, type: UserRestrictionType) {

        await this.cache.publish('restrictions:'+userId, { type })

    }

    async applyRestrictionsOnInitiatorReport(report: IUserReport) {

        const { type, subject, subject_id, from } = report

        if(!AUTO_RESTRICTION_ON_REPORT_TYPES.includes(type)) return

        const restrictionConfig = AUTO_RESTRICTION_ON_REPORT[subject]

        if(!restrictionConfig) return

        const { applied_to, restriction_type, period } = restrictionConfig

        for(let rtype of restriction_type) {
            switch(rtype) {
                case 'avatar_change':
                    await this.applyAvatarChangeRestriction(subject_id, applied_to, period, from.toString())
                    break
                case 'ban':
                    await this.applyBanRestriction(subject_id, applied_to, period, from.toString())
                    break
                default:
                    throw new Error('Unsupported restriction type: '+rtype)
            }
        }

    }

}