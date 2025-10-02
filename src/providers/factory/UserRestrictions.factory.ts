import { In, MoreThanOrEqual } from "typeorm";
import { DbUserRestriction } from "../../model/db/UserRestrictions.dbmodel";
import { UserRestrictionAppliedTo, UserRestrictionType } from "../../types/model/UserRestrictions.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";


export class UserRestrictionsFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbUserRestriction])
    }

    async addUserRestriction(
        type: UserRestrictionType,
        applied_to: UserRestrictionAppliedTo,
        target: string,
        expiry: number,
        issued_by: string = 'system'
    ) {

        const restriction = new DbUserRestriction()
        restriction.type = type
        restriction.applied_to = applied_to
        restriction.target = target
        restriction.iat = Date.now()
        restriction.expiry = expiry
        restriction.issued_by = issued_by
        await this.db.upsert(DbUserRestriction, restriction, { type: true, applied_to: true, target: true })
        return restriction

    }

    async removeRestrictions(
        applied_to: UserRestrictionAppliedTo,
        target: string,
        type?: UserRestrictionType[]
    ) {

        return await this.db.updateMany(
            DbUserRestriction,
            { expiry: Date.now() - 1 },
            {
                applied_to,
                target,
                ...(type ? { type: In(type)} : {})
            }
        )

    }

    async removeRestrictionById(id: number) {
        return await this.db.delete(DbUserRestriction, { id });
    }


    async getRestriction(
        applied_to: UserRestrictionAppliedTo,
        target: string,
        type: UserRestrictionType
    ) {
        
        return this.db.getOne(DbUserRestriction, { where: { applied_to, target, type, expiry: MoreThanOrEqual(Date.now()) } })
    
    }

    async hasRestriction(
        applied_to: UserRestrictionAppliedTo,
        target: string,
        type: UserRestrictionType
    ) {

        return !!(await this.db.count(DbUserRestriction, { where: { applied_to, target, type, expiry: MoreThanOrEqual(Date.now()) } }))

    }
    
}