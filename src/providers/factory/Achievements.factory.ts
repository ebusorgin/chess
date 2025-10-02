import { readFileSync } from "fs";
import { AchievementProgressMessage, IAchievementsConfigEntry } from "../../types/model/Achievements.model";
import { join } from "path";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { DbAchievementProgress } from "../../model/db/AchievementProgress.dbmodel";

export class AchievementsFactory 
extends DatabaseEntityFactory {

    private config: IAchievementsConfigEntry[]

    getConfig(){
        return this.config
    }

    constructor(){
        super([DbAchievementProgress])
        this.config = JSON.parse(readFileSync(
            join(process.cwd(), 'artifacts', 'achievements.json')
        ).toString())
    }

    async getAchievements(userId: number){

        const config = this.getConfig()

        const existing = await this.db.getMany(DbAchievementProgress, { where: { userId } }),
            populate = config.filter(
                ce => !existing.find(ex => ex.achievement_id == ce.id && ex.goal == ce.trigger_at)
            ),
            missingEntries = populate.map(p => {

                const entry = new DbAchievementProgress()
                entry.userId = userId
                entry.goal = p.trigger_at
                entry.achievement_id = p.id
                entry.unlocked = false
                entry.value = 0
                entry.updatedAt = 0

                return entry

            })

        return [
            ...existing,
            ...missingEntries
        ].sort((a, b) => a.achievement_id - b.achievement_id)

    }

    async updateAchievementProgress(upd: AchievementProgressMessage) {

        const { userId, handler, progress, type } = upd

        const results : { unlocked: boolean, achievement_id: number }[] = []

        const configEntries = this.getConfig().filter(e => e.handler == handler),
            entries = await this.getAchievements(userId)

        await Promise.all(
            entries
            .filter(e => !!configEntries.find(ce => ce.id == e.achievement_id))
            .map(async e => {
                e.value = type == 'add' ? e.value + progress : progress
                let unlocked = e.unlocked
                if(unlocked) {
                    results.push({ unlocked: false, achievement_id: e.achievement_id })
                } else {
                    e.updatedAt = Date.now()
                    if(e.value >= e.goal) {
                        e.unlocked = true
                    }
                    results.push({ unlocked: e.unlocked, achievement_id: e.achievement_id })
                }
                await this.db.upsert(DbAchievementProgress, e, { achievement_id: true, userId: true, goal: true })
            })
        )

        return results

    }

}