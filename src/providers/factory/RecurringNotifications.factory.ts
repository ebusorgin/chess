import { readFileSync } from "fs";
import { DbNotificationToken } from "../../model/db/NotificationToken.dbmodel";
import { DbProfileSetting } from "../../model/db/Profile.dbmodel";
import { DbRecurringNotificationStatus } from "../../model/db/RecurringNotificationStatus.dbmodel";
import { IRecurringNotificationScheduleConfigEntry } from "../../types/model/notifications/ScheduledNotification.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { join } from "path";
import { In } from "typeorm";
import { getStartOfDay, getStartOfWeek } from "../../modules/helpers/Time.helpers";
import { IProfileSetting } from "../../types/model/Profile.model";


export class RecurringNotificationsFactory extends DatabaseEntityFactory {

    public config : IRecurringNotificationScheduleConfigEntry[]
    public readonly allHandlers: string[]

    constructor(){
        super([DbRecurringNotificationStatus, DbProfileSetting, DbNotificationToken])
        this.config = JSON.parse(readFileSync(
            join(process.cwd(), 'artifacts', 'recurring_notifications.json')
        ).toString())
        this.allHandlers = Array.from(new Set(this.config.map(c => c.handler)))
    }

    async getUserRecurringHandlers(userId: number, pick?: string[]){

        const handlers = await this.db.getMany(DbRecurringNotificationStatus, {
            where: {
                userId,
                ...(pick ? { handler: In(pick) } : {})
            }
        })

        return handlers

    }

    async pullRecurringSchedulesForUpdate(
        forHandler: string,
        lastRunBefore: number,
        runningAt: number,
        userIdOffsetLow: number,
        limit: number
    ) {

        const nowMinutes = Math.floor((Date.now() % getStartOfDay(Date.now())) / 60000),
            runningAtMinutes = Math.floor(runningAt % (getStartOfDay(runningAt)) / 60000),
            diff = runningAtMinutes - nowMinutes

        const qr = this.db.connection.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {

            const result = await qr.manager.createQueryBuilder()
                .select()
                .from(DbRecurringNotificationStatus, 'recurring_notifications')
                .where(`handler = '${forHandler}'`)
                .andWhere(`"userId" > ${userIdOffsetLow}`)
                .andWhere(`last_run <= ${lastRunBefore}`)
                .andWhere(`relative_tz_offset >= ${diff}`)
                .orderBy(`"userId"`, 'ASC')
                .limit(limit)
                .getRawMany()

            if(result.length) {
                await qr.query(
                    `UPDATE recurring_notifications SET last_run = ${
                        runningAt + 1
                    } WHERE id IN (${result.map(r => r.id).join(',')})`,
                )
            }

            await qr.commitTransaction();

            return result.map(r => ({
                id: +r.id,
                userId: +r.userId,
                handler: r.handler,
                last_run: +r.last_run,
                relative_tz_offset: +r.relative_tz_offset
            }))

        } catch (e) {

            await qr.rollbackTransaction();
            throw e

        } finally {
            
            await qr.release();

        }

    }

    getHandlerRunningSchedules(handler: IRecurringNotificationScheduleConfigEntry) {

        const timeStartFrom =
            (
                handler.time_interval == 'daily'
                    ? getStartOfDay(Date.now()) : // last run was around a yesterday's schedule
                handler.time_interval == 'weekly'
                    ? getStartOfWeek(Date.now()) : // last time was around a last week schedule
                Date.now()
            ),
            runningAt = (
                handler.time_interval == 'daily'
                    ? getStartOfDay(Date.now()) : // current schedule run exact timing
                handler.time_interval == 'weekly'
                    ? getStartOfWeek(Date.now()) : // current schedule run exact timing
                Date.now()
            ) + handler.time_offset

        return { timeStartFrom, runningAt }

    }

    async synchronizeUserRecurringHandlers(userId: number, timezoneSetting?: Omit<IProfileSetting, 'userId'>){
        const tzoffset = timezoneSetting || await this.db.getOne(DbProfileSetting, { where: { userId, name: 'timezone' } })
        const tz = parseInt(tzoffset?.value || '0', 10)
        const existing = await this.getUserRecurringHandlers(userId)
        existing.map(e => { e.relative_tz_offset = tz })
        const nonExisting = this.allHandlers.filter(h => !existing.find(e => e.handler === h))
            .map(h => {
                const rechnd = new DbRecurringNotificationStatus(),
                    handler = this.config.find(c => c.handler === h)!,
                    { timeStartFrom } = this.getHandlerRunningSchedules(handler)
                rechnd.handler = h
                rechnd.userId = userId
                rechnd.last_run = timeStartFrom
                rechnd.relative_tz_offset = tz
                return rechnd
            })
        return (await Promise.all([
            this.db.upsert(DbRecurringNotificationStatus, existing, { userId: true, handler: true }),
            this.db.upsert(DbRecurringNotificationStatus, nonExisting, { userId: true, handler: true })
        ])).flat()
    }

    

}