import { DbUser } from "../../model/db/User.dbmodel";
import { IUserActivityData } from "../../types/events/service/ActivityUpdates.events";
import { IUser } from "../../types/model/User.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";


export class UsersFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbUser])
    }

    async createUser(){

        const user = new DbUser()
        user.createdAt = new Date().getTime()
        return await this.db.save(DbUser, user)

    }

    async getUser(userId: number) : Promise<IUser | null> {

        return await this.db.getOne(DbUser, { where: { id: userId } })

    }

    async deleteUser(userId: number) {

        await this.db.delete(DbUser, { id: userId })

    }

    async getUsersOnline(userIds: number[]): Promise<IUserActivityData[]> {

        if(!userIds.length) return []

        const result : { lastOnline: number, userId: number, isOnline: number, createdAt: number }[] = await this.db.connection
            .createQueryBuilder()
            .select('u."lastOnline" AS "lastOnline"')
            .addSelect('u."isOnline" AS "isOnline"')
            .addSelect('u."createdAt" AS "createdAt"')
            .addSelect('u."id" AS "userId"')
            .from(DbUser, 'u')
            .where(`u."id" IN (${userIds.join(',')})`)
            .getRawMany()

        return result.map(row => ({
            userId: +row.userId,
            lastOnline: +row.lastOnline,
            createdAt: +row.createdAt,
            now: !!+row.isOnline
        }))

    }

    async updateLastOnline(userId: number, isOnline: boolean, lastOnline?: number){

        if(!lastOnline) lastOnline = Date.now()
        await this.db.updateMany(DbUser, { lastOnline, isOnline }, { id: userId })

    }

}