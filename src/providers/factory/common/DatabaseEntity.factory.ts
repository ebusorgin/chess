import { EntitySchema, MixedList } from "typeorm";
import { DatabaseClient } from "../../../modules/DBClient.module";


export class DatabaseEntityFactory {

    db: DatabaseClient

    constructor(entities?: MixedList<string | EntitySchema<any> | Function>){
        this.db = new DatabaseClient(entities)
    }

    async init(){
        await this.db.connect()
    }

    async destroy() {
        await this.db.close()
    }

}