import { MoreThanOrEqual } from "typeorm";
import { DbAppMetrics } from "../../model/db/Metrics.dbmodel";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";


export class MetricsFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbAppMetrics])
    }

    async getMetrics(type: string, from: number = 0) {

        return await this.db.getMany(DbAppMetrics, { where: { type, period: MoreThanOrEqual(from) } })

    }

    async saveMetricsEntry(type: string, subject: string, value: number, period: number) {

        const entry = new DbAppMetrics()
        entry.type = type
        entry.subject = subject
        entry.value = value
        entry.period = period
        await this.db.save(DbAppMetrics, entry)

    }

}