import { EntityTarget, LessThan, MoreThan, ObjectLiteral, SelectQueryBuilder } from "typeorm";
import { DbRatingEntry, DbRatingShiftStatRecord } from "../../model/db/Ratings.dbmodel";
import { ChessGameMode } from "../../types/model/ChessGame.model";
import { IRatingEntry } from "../../types/model/Ratings.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { DbProfile } from "../../model/db/Profile.dbmodel";
import { validateSafeSQLParam } from "../../model/helpers/Validators";
import { IProfile } from "../../types/model/Profile.model";
import { LeaderboardEntryDTO } from "../../model/cache/Leaderboard.cachemodel";

const DEFAULT_RATING_STAT_PERIOD = 86_400_000; // 24h

const DEFAULT_RATING_STAT_KEEPALIVE = DEFAULT_RATING_STAT_PERIOD * 365; // 1 year

export class RatingsFactory extends DatabaseEntityFactory {

    constructor(){

        super([
            DbRatingEntry,
            DbRatingShiftStatRecord,
            DbProfile,
        ])

    }

    private async upsertEntry(userId: number, mode: ChessGameMode, ratingShift: number = 0)
    : Promise<[entry: IRatingEntry, isNew: boolean, actualShift: number]> {

        let entry = await this.db.getOne(DbRatingEntry, { where: { userId, mode } }),
            actual = ratingShift,
            isNew = false
        if(!entry) {
            entry = new DbRatingEntry()
            entry.userId = userId
            entry.mode = mode
            entry.value = ratingShift
            isNew = true //TODO: obtain from upsert result
            await this.db.upsert(DbRatingEntry, entry, { userId: true, mode: true })

        } else if(ratingShift) {
            entry.value += ratingShift
            if(entry.value < 0) {
                actual = ratingShift + Math.abs(entry.value)
                entry.value = 0
            }
            await this.db.save(DbRatingEntry, entry)
        }
        return [entry, isNew, actual]

    }

    private getStatRecordPeriod(timestamp: number) {

        return timestamp - timestamp % DEFAULT_RATING_STAT_PERIOD

    }

    private async getStatEntryForPeriod(
        userId: number,
        mode: ChessGameMode,
        timestamp: number
    ) {
        
        const period = this.getStatRecordPeriod(timestamp)

        return await this.db.getOne(DbRatingShiftStatRecord, { where: { userId, mode, period }})

    }

    async getTotalRating(userId: number) {

        const { total } = await this.db.connection.createQueryBuilder()
            .select('SUM(re.value) as total')
            .from(DbRatingEntry, 're')
            .where('re."userId" = :userId', { userId })
            .getRawOne()

        return +total

    }

    async getUsersTotalRatings(userIds: number[]){

        if(!userIds.length) return []

        const list = await this.db.connection.createQueryBuilder()
            .select('SUM(re.value) AS total, re."userId" AS "userId"')
            .from(DbRatingEntry, 're')
            .where(`re."userId" IN (${userIds.join(',')})`)
            .groupBy('re."userId"')
            .getRawMany()

        return list.map(entry => ({ userId: +entry.userId, rating: +entry.total }))
        
    }

    async getCompositeStatEntriesFromPeriod(userId: number, timestamp: number) {

        const period = this.getStatRecordPeriod(timestamp)

        return (await this.db.connection.createQueryBuilder()
            .select('SUM("rs"."value") AS "value"')
            .addSelect('"rs"."period" AS "period"')
            .from(DbRatingShiftStatRecord, 'rs')
            .where('"rs"."userId" = :userId', { userId })
            .andWhere('"rs"."period" >= :period', { period })
            .groupBy('"rs"."period"')
            .orderBy('"rs"."period"', 'ASC')
            .getRawMany() as { value: string, period: string }[]
        ).map(({ value, period }) => ({ value: +value, period: +period }))
        
    }

    private async createStatEntryForPeriod(userId: number, mode: ChessGameMode, timestamp: number, initialValue: number = 0) {

        const entry = new DbRatingShiftStatRecord()
        entry.mode = mode
        entry.userId = userId
        entry.period = this.getStatRecordPeriod(timestamp)
        entry.value = initialValue
        await this.db.save(DbRatingShiftStatRecord, entry)
        return entry

    }

    async updateRatingEntry(userId: number, mode: ChessGameMode, ratingShift: number, overrideTimestamp?: number) {

        const [entry, isNew, actualShift] = await this.upsertEntry(userId, mode, ratingShift),
            now = overrideTimestamp || Date.now()

        let stat = await this.getStatEntryForPeriod(userId, mode, now)
        if(!stat) {
            await this.db.delete(DbRatingShiftStatRecord, {
                period: LessThan(this.getStatRecordPeriod(now - DEFAULT_RATING_STAT_KEEPALIVE)),
                userId
            })
            stat = await this.createStatEntryForPeriod(userId, mode, now, actualShift)
        } else {
            
            stat.value += actualShift
            await this.db.save(DbRatingShiftStatRecord, stat)

        }
        return [entry, actualShift] as [entry: IRatingEntry, actualShift: number]

    }

    async getRatingEntry(userId: number, mode: ChessGameMode) {

        const [entry] = await this.upsertEntry(userId, mode)
        return entry

    }

    /**
     * DEPRECATED: currently unused
     */
    async getPosition(userId: number, mode: ChessGameMode){

        const [entry] = await this.upsertEntry(userId, mode, 0),
            countUp = await this.db.count(DbRatingEntry, {
                where: [{
                    mode,
                    value: MoreThan(entry.value)
                }, {
                    mode,
                    value: entry.value,
                    userId: LessThan(entry.userId)
                }]
            })

        return { position: countUp + 1, entry: {...entry, value: +entry.value > 0 ? +entry.value : 0 } }

    }

    async getPositionComposite(userId: number){

        const entry = await this.db.connection.createQueryBuilder()
            .select('SUM("r"."value") AS "value"')
            .addSelect('"r"."userId" AS "userId"')
            .from(DbRatingEntry, 'r')
            .groupBy('"r"."userId"')
            .where('"r"."userId" = :userId', { userId })
            .getRawOne() as { value: number, userId: number },
            value = entry ? +entry.value : 0 || 0

        const countUp = await this.db.connection.createQueryBuilder()
            .select('SUM("r"."value") AS "value"')
            .from(DbRatingEntry, 'r')
            .innerJoin(DbProfile, 'p', 'p."userId" = r."userId"')
            .groupBy('"r"."userId"')
            .where(
                '("value" > :value OR ("value" = :value AND "r"."userId" > :userId )) AND p."hidden" = 0',
                { value, userId }
            )
            .getCount()
            
        return { position: countUp + 1, entry: entry ? {
            value: +entry.value > 0 ? +entry.value : 0,
            userId: +entry.userId
        } : { value: 0, userId } }

    }

    async getPositionTimed(userId: number, fromEpoch: number) {

        const period = this.getStatRecordPeriod(fromEpoch)

        const entry = await this.db.connection.createQueryBuilder()
            .select('SUM("r"."value") AS "value"')
            .addSelect('"r"."userId" AS "userId"')
            .from(DbRatingShiftStatRecord, 'r')
            .groupBy('"r"."userId"')
            .where('"r"."userId" = :userId AND "r"."period" >= :period', { userId, period })
            .getRawOne() as { value: number, userId: number },
            value = entry ? +entry.value : 0 || 0

        const countUp = await this.db.connection.createQueryBuilder()
            .select('SUM("r"."value") AS "value"')
            .from(DbRatingShiftStatRecord, 'r')
            .innerJoin(DbProfile, 'p', 'p."userId" = r."userId"')
            .groupBy('"r"."userId"')
            .where(
                'p."hidden" = 0 AND ("value" > :value OR ("value" = :value AND "r"."userId" > :userId )) '+
                'AND "r"."period" >= :period',
                { value, userId, period }
            ).getCount()
            
        return { position: countUp + 1, entry: entry ? {
            value: +entry.value > 0 ? +entry.value : 0,
            userId: +entry.userId
        } : { value: 0, userId } }

    }

    async getPositionCompositeCountry(userId: number, country?: string) {

        if(!country) {
            const profile = await this.db.getOne(DbProfile, { where: { userId } })
            country = profile ? profile.country : ''
        }

        const entry = await this.db.connection.createQueryBuilder()
            .select('SUM("r"."value") AS "value"')
            .addSelect('"r"."userId" AS "userId"')
            .from(DbRatingShiftStatRecord, 'r')
            .innerJoin(DbProfile, 'p', '"p"."userId" = "r"."userId"')
            .groupBy('"r"."userId"')
            .where('"r"."userId" = :userId AND "p"."country" = :country', { userId, country })
            .getRawOne() as { value: number, userId: number },
            value = entry ? +entry.value : 0 || 0

        const countUp = await this.db.connection.createQueryBuilder()
            .select('SUM("r"."value") AS "value"')
            .from(DbRatingShiftStatRecord, 'r')
            .innerJoin(DbProfile, 'p', '"p"."userId" = "r"."userId"')
            .groupBy('"r"."userId"')
            .where(
                '"p"."hidden" = 0 AND ("value" > :value OR ("value" = :value AND "r"."userId" > :userId )) '+
                'AND "p"."country" = :country',
                { value, userId, country }
            ).getCount()
            
        return { position: countUp + 1, entry: entry ? {
            value: +entry.value,
            userId: +entry.userId
        } : { value: 0, userId } }

    }

    private async acquireBoardFromQuery(
        take: number, skip: number,
        entity: EntityTarget<ObjectLiteral>,
        hook: (query: SelectQueryBuilder<any>) => SelectQueryBuilder<any>
    ) {

        const query = this.db.connection.createQueryBuilder()
            .select('MIN("r"."userId") AS "userId"')
            .from(entity, 'r')
            .innerJoin(DbProfile, 'p', '"p"."userId" = "r"."userId"')
            .groupBy('"r"."userId"')
            .limit(take)
            .offset(skip)
            
        const entries = (await hook(query).getRawMany()) as ({ value: string, userId: string } & IProfile)[]

        return entries.map(({ value, userId }) => ({
            value: +value, userId: +userId
        }))

    }

    async getCompositeBoard(take: number, fromPosition: number = 0) : Promise<Omit<LeaderboardEntryDTO, 'position'>[]> {

        return await this.acquireBoardFromQuery(take, fromPosition, DbRatingEntry, qb => 

            qb.addSelect('SUM("r"."value") AS "value"')
                .where('p."hidden" = 0 AND "r"."value" > 0')
                .addOrderBy('"value"', 'DESC')
                .addOrderBy('"r"."userId"', 'ASC')

        )

    }

    async getTimedBoard(fromTimestamp: number, take: number, fromPosition: number = 0) : Promise<Omit<LeaderboardEntryDTO, 'position'>[]> {

        const period = this.getStatRecordPeriod(fromTimestamp)

        return await this.acquireBoardFromQuery(take, fromPosition, DbRatingShiftStatRecord, qb =>

            qb.addSelect('SUM("r"."value") AS "value"')
                .where('p."hidden" = 0 AND "r"."period" >= :period AND "r"."value" > 0', { period })
                .addOrderBy('"value"', 'DESC')
                .addOrderBy('"r"."userId"', 'ASC')

        )

    }

    async getCountryBoard(country: string, take: number, fromPosition: number = 0) : Promise<Omit<LeaderboardEntryDTO, 'position'>[]>{

        if(!validateSafeSQLParam(country))
            throw new Error('Forbidden characters detected in `country` field: '+country)

        return await this.acquireBoardFromQuery(take, fromPosition, DbRatingEntry, qb => 

            qb.addSelect('SUM("r"."value") AS "value"')
                .where('p."hidden" = 0 AND "p"."country" = :country AND "r"."value" > 0', { country })
                .addOrderBy('"value"', 'DESC')
                .addOrderBy('"r"."userId"', 'ASC')

        )

    }

    async getBoard(mode: ChessGameMode, take: number, fromPosition: number = 0) : Promise<Omit<LeaderboardEntryDTO, 'position'>[]> {

        return await this.acquireBoardFromQuery(take, fromPosition, DbRatingEntry, qb => 

            qb.addSelect('MAX("r"."value") as "value"')
                .where('p."hidden" = 0 AND "r"."mode" = :mode AND "r"."value" > 0', { mode })
                .addOrderBy('"value"', 'DESC')
                .addOrderBy('"r"."userId"', 'ASC')

        )

    }

    async flushEntries(userId: number, mode?: ChessGameMode) {

        await this.db.delete(DbRatingEntry, mode ? { userId, mode } : { userId })
        await this.db.delete(DbRatingShiftStatRecord, mode ? { userId, mode } : { userId })

    }
    
}