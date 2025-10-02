import { FindOptionsWhere, In, Not } from "typeorm";
import { DbExternalAuthUser } from "../../model/db/ExternalAuthUser.dbmodel";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";


export class ExternalUserAuthFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbExternalAuthUser])
    }

    async getByUid(uid: string, auth_type: string, auth_providers?: string[]) {

        return await this.db.getOne(DbExternalAuthUser, { where: {
            uid, auth_type, deleted: false,
            ...(auth_providers ? { auth_provider: In(auth_providers) } : {})
        }})

    }

    async getByUserId(userId: number, auth_type?: string){

        return await this.db.getOne(DbExternalAuthUser, { where: { userId, auth_type, deleted: false }})

    }

    async getByEmail(email: string, except_providers?: string[]){

        return await this.db.getOne(DbExternalAuthUser, { where: {
            email, deleted: false,
            ...(except_providers ? { auth_provider: Not(In(except_providers)) } : {})
        }})

    }

    async createLink(
        userId: number,
        uid: string,
        auth_type: string,
        auth_provider: string,
        email: string
    ){

        const link = new DbExternalAuthUser()
        link.uid = uid
        link.userId = userId
        link.auth_type = auth_type
        link.auth_provider = auth_provider
        link.email = email

        await this.db.save(DbExternalAuthUser, link)

        return link

    }

    async removeLink(query: { userId?: number, uid?: String }, auth_type?: string){

        if(!query.userId && !query.uid) throw new Error('Query parameters must contain either `uid` or `userId`, or both')

        await this.db.updateMany(DbExternalAuthUser, { deleted: true }, { ...query, auth_type } as FindOptionsWhere<DbExternalAuthUser>)

    }

    async updateLinkEmail(userId: number, email: string){

        await this.db.updateMany(DbExternalAuthUser, { email }, { userId })

    }

}