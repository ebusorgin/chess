import { Not } from "typeorm";
import { DEFAULT_DESK_IDENTIFIER } from "../../constants/Desk.constants";
import { DbDesk } from "../../model/db/Desk.dbmodel";
import { validateSafeSQLParam } from "../../model/helpers/Validators";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";

export class DesksFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbDesk])
    }

    async getActiveDesk(userId: number) {

        let current = await this.db.getOne(DbDesk, { where: { userId, active: true }})
        if(!current) {
            current = await this.getUserDeskById(userId, DEFAULT_DESK_IDENTIFIER, true)
        }
        return current

    }

    async getUserDeskById(userId: number, desk_id: string, setActiveIfNotExists: boolean = false) {

        if(!validateSafeSQLParam(desk_id))
            throw new InvalidParameterError('Desk ID contains invalid characters: '+desk_id)

        let current = await this.db.getOne(DbDesk, { where: { userId, desk_id }})
        if(!current) {
            current = new DbDesk()
            current.desk_id = desk_id
            current.userId = userId
            current.wins = 0
            current.active = setActiveIfNotExists
            current = await this.db.save(DbDesk, current)
            await this.db.updateMany(DbDesk, { active: false }, { id: Not(current.id), userId })
        }
        return current

    }

    async listUserDesks(userId: number) {

        return await this.db.getMany(DbDesk, { where: { userId }})

    }

    async setActiveDesk(userId: number, desk_id: string) {

        let current = await this.db.getOne(DbDesk, { where: { userId, desk_id }})
        if(!current)
            current = await this.getUserDeskById(userId, desk_id, true)
        else {
            current.active = true
            await this.db.updateMany(DbDesk, { active: false }, { id: Not(current.id), userId })
            await this.db.save(DbDesk, current)
        }
        return current

    }

    async updateCurrentDeskWinsCounter(userId: number, wins: number) {

        const desk = await this.getActiveDesk(userId)
        desk.wins += wins
        return await this.db.save(DbDesk, desk)

    }

}