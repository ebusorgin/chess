import { DbFriendRequest } from "../../model/db/FriendRequest.dbmodel";
import { DbFriendship } from "../../model/db/Friendship.dbmodel";
import { IFriendRequest, IFriendship, IProfileFriendshipStatus } from "../../types/model/Friendships.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { AlreadyExistsError } from "../../types/errors/Idempotence.errors";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { In } from "typeorm";
import { DbProfile } from "../../model/db/Profile.dbmodel";
import { IProfile } from "../../types/model/Profile.model";

export class FriendshipsFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbFriendship, DbFriendRequest, DbProfile])
    }

    async isFriendOf(userId: number, of: number){

        const friendship = await this.db.getOne(DbFriendship, { where: [
            { userId, with: of },
            { userId: of, with: userId }
        ] })

        if(friendship) return true;
        return false;

    }

    async hasPendingRequest(userId: number, other: number): Promise<'in' | 'out' | 'none'> {

        const request = await this.db.getOne(DbFriendRequest, { where: [
            { from: userId, to: other },
            { from: other, to: userId }
        ] })

        if(!request) return 'none'
        if(request.from == userId) return 'out'
        else return 'in'

    }

    async getPendingRequests(userId: number, type: 'in' | 'out', page: number, items: number)
    : Promise<(IFriendRequest & { profile: IProfile })[]> {

        const query = this.db.connection.createQueryBuilder(DbFriendRequest, 'fr')
            .select('fr."from" AS "from"')
            .addSelect('fr."to" AS "to"')
            .addSelect('fr."iat" AS "iat"')
            .addSelect('p."userId" AS "userId"')
            .addSelect('p."displayName" AS "displayName"')
            .addSelect('p."avatar" AS "avatar"')
            .addSelect('p."hidden" AS "hidden"')
            .addSelect('p."bio" AS "bio"')
            .addSelect('p."country" AS "country"')
            .innerJoin(DbProfile, 'p', `p."userId" = fr."${ type == 'in' ? 'from' : 'to' }"`)
            .where(type == 'in' ? 'fr."to" = :userId' : 'fr."from" = :userId', { userId })
            .andWhere('p.hidden = 0')
            .orderBy('fr."iat"', 'DESC')
            .offset(page * items)
            .limit(items)

        const requests = await query.getRawMany() as Record<
            keyof (IFriendRequest & IProfile), string
        >[]

        return requests.map(r => {

            const res : IFriendRequest & { profile: IProfile } = {

                from: +r.from,
                to: +r.to,
                iat: +r.iat,
                profile: {
                    userId: +r.userId,
                    displayName: r.displayName,
                    avatar: r.avatar,
                    hidden: r.hidden == '1',
                    bio: r.bio,
                    country: r.country
                }

            }

            return res

        })

    }

    async getFriendshipsList(
        userId: number,
        page: number,
        items: number,
        asUser: number = 0
    ) {

        let query = this.db.connection.createQueryBuilder()
            .select('f')
            .from(DbFriendship, 'f')
            .innerJoin(DbProfile, 'pu', 'pu."userId" = f."userId"')
            .innerJoin(DbProfile, 'pw', 'pw."userId" = f."with"')
            .where('(f."userId" = :userId OR f."with" = :userId) AND pw."hidden" = 0 AND pu."hidden" = 0', { userId })
            .groupBy('f."id"')
            .limit(items)
            .offset(page * items)

        if(asUser && userId != asUser)
            query = query.andWhere('(f."userId" != :asUser AND f."with" != :asUser)', { asUser })

        const requests = await query.getMany()

        return requests

    }

    async sendRequest(from: number, to: number) {

        const [hasPending, isFriendOf] = await Promise.all([
            this.hasPendingRequest(from, to),
            this.isFriendOf(from, to)
        ])

        if(hasPending != 'none')
            throw new AlreadyExistsError('Request already sent, awaiting approval')

        if(isFriendOf)
            throw new AlreadyExistsError('Already befriended')
        
        const request = new DbFriendRequest()
            request.from = from
            request.to = to
            request.iat = new Date().getTime()

        await this.db.save(DbFriendRequest, request)

    }

    async approveRequest(approveBy: number, requestedBy: number) : Promise<IFriendship> {

        const [pending, isFriendOf] = await Promise.all([
            this.hasPendingRequest(approveBy, requestedBy),
            this.isFriendOf(approveBy, requestedBy)
        ])

        if(isFriendOf) throw new AlreadyExistsError('Already befriended')

        if(pending != 'in') throw new InvalidParameterError(
            `Incorrect incoming request state: expected "out" but got "${pending}"`
        )

        const friendship = new DbFriendship()
            friendship.userId = approveBy
            friendship.with = requestedBy
            friendship.createdAt = new Date().getTime()

        await Promise.all([
            this.db.save(DbFriendship, friendship),
            this.db.delete(DbFriendRequest, { from: requestedBy, to: approveBy })
        ])

        return { userId: friendship.userId, with: friendship.with, createdAt: friendship.createdAt }

    }

    /**
     * Reject incoming friend request
     * @param userId Requested friendship user ID. For self-rejecting friend requests: ID of receiver; For rejecting incoming requests: ID of sender
     * @param rejectedBy Request rejection initiator user ID
     * @returns 
     */
    async rejectRequest(userId: number, rejectedBy: number) {

        const pending = await this.hasPendingRequest(rejectedBy, userId)

        switch(pending) {

            case 'none': return;

            case 'out':
                await this.db.delete(DbFriendRequest, { from: rejectedBy, to: userId });
                break;
            case 'in':
                await this.db.delete(DbFriendRequest, { from: userId, to: rejectedBy });
                break;

        }

        return pending;

    }

    async getTotalFriends(userId: number, asUser: number = 0){

        let query = this.db.connection.createQueryBuilder()
            .select()
            .from(DbFriendship, 'f')
            .innerJoin(DbProfile, 'pu', 'pu."userId" = f."userId"')
            .innerJoin(DbProfile, 'pw', 'pw."userId" = f."with"')
            .where('(f."userId" = :userId OR f."with" = :userId) AND pw."hidden" = 0 AND pu."hidden" = 0', { userId })
            .groupBy('f."id"')

        if(asUser && userId != asUser)
            query = query.andWhere('(f."userId" != :asUser AND f."with" != :asUser)', { asUser })
            
        const count = await query.getCount()

        return count

    }

    async deleteFromFriends(userId: number, friendId: number) {

        await Promise.all([
            this.db.delete(DbFriendship, { userId, with: friendId }),
            this.db.delete(DbFriendship, { userId: friendId, with: userId })
        ])

    }

    async getFriendshipsWith(userIds: number[], withUserId: number) : Promise<{ [userId: number]: IProfileFriendshipStatus }> {

        const [requests_in, requests_out, friendships] = await Promise.all([
            this.db.getMany(DbFriendRequest, {
                where: { from: In(userIds), to: withUserId },
            }),
            this.db.getMany(DbFriendRequest, {
                where: { to: In(userIds), from: withUserId }
            }),
            this.db.getMany(DbFriendship, {
                where: [{ userId: withUserId, with: In(userIds) }, { userId: In(userIds), with: withUserId}]
            })
        ])

        const result : { [userId: number]: IProfileFriendshipStatus } = {}

        userIds.map(uid => {
            result[uid] = { isFriend: false, requested: 'none' }
        })

        requests_in.map(rin => {
            result[rin.from].requested = 'in'
        })
        requests_out.map(rout => {
            result[rout.to].requested = 'out'
        })
        friendships.map(fr => {
            const userId = fr.userId == withUserId ? fr.with : fr.userId
            result[userId].isFriend = true
        })

        return result

    }

}