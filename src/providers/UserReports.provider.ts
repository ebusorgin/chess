import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { UserReportsFactory } from "./factory/UserReports.factory";
import {DbUserReport} from "../model/db/UserReport.dbmodel";
import { UserRestrictionsProvider } from "./UserRestrictions.provider";
import { AUTO_REMOVE_FRIENDSHIP_REPORT_TYPES, AUTO_REMOVE_FRIENDSHIP_SUBJECT_TYPES } from "../constants/UserReports.constants";
import { ServiceMessaging } from "../modules/events/mq/ServiceMessaging.module";


@Injectable()
export class UserReportsProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private reports: UserReportsFactory
    private mq: ServiceMessaging

    constructor(
        private restrictions?: UserRestrictionsProvider
    ){
        this.reports = new UserReportsFactory()
        this.mq = new ServiceMessaging()
    }

    async onApplicationBootstrap() {
        await this.reports.init()
    }

    async onApplicationShutdown(signal?: string) {
        await this.reports.destroy()
    }

    async createReport(
        fromUserId: number,
        subject: string,
        subject_id: number,
        type: string,
        message: string,
        meta: string = ''
    ){

        const report = await this.reports.createReport(fromUserId, subject, subject_id, type, message, meta)

        if(!this.restrictions) return report

        const isRestrictionInitiator = await this.restrictions.hasInitiatorPermit(fromUserId)

        if(isRestrictionInitiator) await this.restrictions.applyRestrictionsOnInitiatorReport(report)

        if(AUTO_REMOVE_FRIENDSHIP_REPORT_TYPES.includes(type) && AUTO_REMOVE_FRIENDSHIP_SUBJECT_TYPES.includes(subject)) {
            const withUserId = subject_id, userId = fromUserId
            await this.mq.sendMessage('auto_friend_removals', { userId, withUserId }, { default_dlq: 'auto_friend_removals_dlq' })
        }

        return report

    }

    async listReports(range: number, page: number = 0) {

        return await this.reports.listReports(range, page)

    }

    async listReportsAfter(after: number, range: number, page: number = 0) {

        return await this.reports.listReportsAfter(after, range, page)

    }

    async listUserReports(userId: number, range: number, page: number = 0) {

        return await this.reports.listUserReports(userId, range, page)

    }

    async deleteReport(reportId: number) {

        return await this.reports.deleteReport(reportId)

    }

    async generateUserDeleteRequest(userId: number) {

        if(await this.reports.hasExistingReport(userId,
            'user_delete_request',
            userId,
            'delete'
        )) return null
        
        return await this.createReport(
            userId,
            'user_delete_request',
            userId,
            'delete',
            '[AUTO_GENERATED]: User has issued a request to delete own account'
        )

    }
    async editReport(reportId: number, updateData: Partial<DbUserReport>) {
        return await this.reports.editReport(reportId, updateData);
    }

}