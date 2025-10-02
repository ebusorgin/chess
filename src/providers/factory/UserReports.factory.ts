import { MoreThanOrEqual } from "typeorm";
import { DbUserReport } from "../../model/db/UserReport.dbmodel";
import { validateSafeSQLParam } from "../../model/helpers/Validators";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import {RecordNotFoundError} from "../../types/errors/Idempotence.errors";


export class UserReportsFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbUserReport])
    }

    async createReport(
        fromUserId: number,
        subject: string,
        subject_id: number,
        type: string,
        message: string,
        meta: string = ''
    ){

        const input = { subject, type, message, meta }

        for(let field of Object.keys(input)) {
            if(!validateSafeSQLParam(input[field]))
                throw new InvalidParameterError('Invalid input value for field '+field+': conntains forbidden characters')
        }

        const report = new DbUserReport()
        report.from = fromUserId
        report.subject_id = subject_id || 0
        Object.assign(report, input)
        report.iat = Date.now()
        report.tags = ''
        return await this.db.save(DbUserReport, report)

    }

    async listReports(range: number, page: number = 0) {

        return await this.db.getMany(DbUserReport, {
            order: { id: 'DESC' },
            skip: page * range,
            take: range
        })

    }

    async listReportsAfter(after: number, range: number, page: number = 0) {

        return await this.db.getMany(DbUserReport, {
            where: { iat: MoreThanOrEqual(after) },
            order: { id: 'DESC' },
            skip: page * range,
            take: range
        })

    }

    async listUserReports(userId: number, range: number, page: number = 0) {

        return await this.db.getMany(DbUserReport, {
            where: { from: userId },
            order: { id: 'DESC' },
            skip: page * range,
            take: range
        })

    }

    async deleteReport(reportId: number) {

        return await this.db.delete(DbUserReport, { id: reportId })

    }

    async hasExistingReport(fromUserId: number, subject: string, subject_id: number, type: string) {

        return !!(await this.db.getOne(DbUserReport, { where: { from: fromUserId, subject, subject_id, type } }))

    }
    async editReport(reportId: number, updateData: Partial<DbUserReport>) {
        for (let field of Object.keys(updateData)) {
            if (typeof updateData[field] === "string" && !validateSafeSQLParam(updateData[field])) {
                throw new InvalidParameterError(`Invalid input value for field ${field}: contains forbidden characters`);
            }
        }

        const existingReport = await this.db.getOne(DbUserReport, { where: { id: reportId } });
        if (!existingReport) {
            throw new RecordNotFoundError(`Report with ID ${reportId} not found`);
        }

        Object.assign(existingReport, updateData);
        return await this.db.save(DbUserReport, existingReport);
    }

}