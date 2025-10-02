import { DbRestrictionInitiator } from "../../model/db/UserRestrictions.dbmodel";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";


export class RestrictionInitiatorsFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbRestrictionInitiator])
    }

    async addRestrictionInitiatorPermit(userId: number) {

        const exists = await this.db.getOne(DbRestrictionInitiator, { where: { userId } })

        if(exists) return exists

        const initiator = new DbRestrictionInitiator()
        initiator.userId = userId
        return await this.db.save(DbRestrictionInitiator, initiator)

    }

    async removeRestrictionInitiatorPermit(userId: number) {

        return await this.db.delete(DbRestrictionInitiator, { userId })

    }

    async hasInitiatorPermit(userId: number) {

        return !!(await this.db.count(DbRestrictionInitiator, { where: { userId } }))

    }

}