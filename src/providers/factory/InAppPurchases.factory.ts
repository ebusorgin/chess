import { ILike, In, MoreThanOrEqual } from "typeorm";
import { DbIAPTransactionLogEntry, DbIapTransfer, DbInAppSubscription } from "../../model/db/InAppPurchase.dbmodel";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { validateSafeSQLParam } from "../../model/helpers/Validators";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";

export class InAppPurchasesFactory 
extends DatabaseEntityFactory {

    constructor(){
        super([DbInAppSubscription, DbIAPTransactionLogEntry, DbIapTransfer])
    }

    async logTransactionEvent(event_type: string, event_id: string, app_user_id: string | null, alias: string | null){
        return await this.db.save(DbIAPTransactionLogEntry, {
            event_type, event_id,
            app_user_id: app_user_id || '0',
            alias, iat: Date.now()
        })
    }

    async updateSubscription(
        app_user_id: string,
        alias: string | null,
        type: string,
        purchase_id: string,
        expiry: number
    ){

        let entry = await this.db.getOne(DbInAppSubscription, { where: { purchase_id } })
        
        if(!entry) {
            entry = new DbInAppSubscription()
            entry.alias = alias
            entry.purchase_id = purchase_id
        }

        entry.app_user_id = app_user_id
        entry.type = type
        entry.iat = Date.now()
        entry.expiry = expiry
        return await this.db.save(DbInAppSubscription, entry)
        
    }

    async changeSubscriptionsOwnership(from: string, from_alias: string | null, to: string, to_alias: string | null){

        return await this.db.updateMany(
            DbInAppSubscription,
            {
                prev_user_id: from.toString(), prev_user_alias: from_alias,
                app_user_id: to.toString(), alias: to_alias
            },
            { app_user_id: from.toString() }
        )

    }

    async getSubscriptions(app_user_id: string, activeOnly: boolean = false){
        return await this.db.getMany(DbInAppSubscription, { where:
            activeOnly ? { app_user_id, expiry: MoreThanOrEqual(Date.now()) } : { app_user_id }
        })
    }

    async hasActiveSubscriptions(app_user_id: string) {
        return await this.db.count(DbInAppSubscription, { where: { app_user_id, expiry: MoreThanOrEqual(Date.now()) } })
    }

    async getSubscriptionByTransactionId(transaction_id: string){
        return await this.db.getOne(DbInAppSubscription, { where: { purchase_id: ILike(transaction_id+'%') } })
    }

    async getUsersActiveSubscriptions(app_user_ids: string[]) : Promise<{ app_user_id: string, hasSubscription: boolean }[]> {

        if(!app_user_ids.length) return []

        const subs = await this.db.connection.createQueryBuilder()
            .select('"app_user_id", COUNT(id) AS total')
            .from(DbInAppSubscription, 'iap')
            .where(`iap."app_user_id" IN (${
                app_user_ids.map(uid => `'${uid}'`).join(',')    
            })`)
            .andWhere(`iap."expiry" >= ${Date.now()}`)
            .groupBy('iap."app_user_id"')
            .getRawMany() as { app_user_id: string, total: string }[]


        return app_user_ids.map(app_user_id => {
            return {
                app_user_id,
                hasSubscription:
                    !!+(subs.find(s => s.app_user_id == app_user_id) || { total: '0' }).total
            }
        })

    }

    async removeSubscriptions(app_user_id: string, type?: string){
        return await this.db.delete(DbInAppSubscription, type ? { app_user_id, type } : { app_user_id })
    }

    async scheduleTransfers(from: string, to: string){

        const subs = await this.db.getMany(DbInAppSubscription, {
            where: { app_user_id: from, expiry: MoreThanOrEqual(Date.now()) }
        })

        const transfers = await Promise.all(subs.map(async sub => {

            const transfer = new DbIapTransfer()
            transfer.from_user_id = from
            transfer.to_user_id = to
            transfer.purchase_id = sub.purchase_id
            transfer.resolved_to_user_id = ''
            transfer.iat = Date.now()
            transfer.exec = 0
            return await this.db.save(DbIapTransfer, transfer)

        }))

        return { affected: transfers.length }

    }

    async scheduleTransfersExecution(user_ids: string[]) {

        for(let uid of user_ids)
            if(!validateSafeSQLParam(uid))
                throw new InvalidParameterError('Invalid user ID: '+uid)


        const [result_owner, result_recipient] = await Promise.all([
            this.db.updateMany(DbIapTransfer, { exec: 1 }, { from_user_id: In(user_ids) }),
            this.db.updateMany(DbIapTransfer, { exec: 1 }, { to_user_id: In(user_ids) })
        ])

        return { affected: (result_owner.affected || 0) + (result_recipient.affected || 0) }

    }

    async unschedulePurchaseTransfers(purchase_id: string){
        return await this.db.delete(DbIapTransfer, { purchase_id })
    }

    async getPendingTransferRecipients(limit: number, offset: number) {

        const recipients = await this.db.connection.createQueryBuilder()
            .select('DISTINCT(t."to_user_id") AS "to_user_id"')
            .from(DbIapTransfer, 't')
            .where('t."resolved_to_user_id" = \'\' AND t."exec" = 1')
            .orderBy('t."to_user_id"', 'ASC')
            .limit(limit)
            .offset(offset)

        return (await recipients.getRawMany()).map(r => r.to_user_id) as string[]

    }

    async returnPendingTransfersTo(to_user_id: string) {

        await this.db.updateMany(DbIapTransfer, { resolved_to_user_id: '', exec: 0 }, { to_user_id })

    }

    async resolveTransfers(to_user_id: string, resolved_to_user_id: string) {

        const transfers = await this.db.getMany(DbIapTransfer, { where: { to_user_id, resolved_to_user_id: '' } })

        await Promise.all(transfers.map(async transfer => {

            transfer.resolved_to_user_id = resolved_to_user_id
            await this.db.save(DbIapTransfer, transfer)
            await this.db.updateMany(DbInAppSubscription, {
                app_user_id: resolved_to_user_id,
                prev_user_id: transfer.from_user_id
            }, {
                purchase_id: transfer.purchase_id
            })

        }))

        return transfers.length

    }

}