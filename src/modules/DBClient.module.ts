import { DataSource, EntitySchema, EntityTarget, FindManyOptions, FindOneOptions, FindOptionsWhere, MixedList, UpdateOptions } from "typeorm";
import { CockroachConnectionOptions } from "typeorm/driver/cockroachdb/CockroachConnectionOptions";
import fs, { existsSync, mkdirSync, unlinkSync } from 'fs'
import { QueryDeepPartialEntity } from "typeorm/query-builder/QueryPartialEntity";
import { SqliteConnectionOptions } from "typeorm/driver/sqlite/SqliteConnectionOptions";
import { join } from "path";
import { PostgresConnectionOptions } from "typeorm/driver/postgres/PostgresConnectionOptions";

let connectionOptionsOverrides : Partial<SqliteConnectionOptions | CockroachConnectionOptions> = {}

export const setDBConnectionOverrides = (overrides: Partial<SqliteConnectionOptions | CockroachConnectionOptions>) => {
    connectionOptionsOverrides = overrides
}

const tempdir = join(process.cwd(), '.trash'),
    tempfile = join(tempdir, 'sqlite.db')

if(process.env.NODE_ENV == 'test') {

    mkdirSync(tempdir, { recursive: true })
    if(existsSync(tempfile)) unlinkSync(tempfile)

}

const getConnectionOptions = () => {

    if(process.env.NODE_ENV == 'test') {

        // mockup for unit tests
        const dsOptions : SqliteConnectionOptions = {

            type: 'sqlite',
            logging: ['error'],
            database: tempfile,
            extra: {
                enableSharedCache: true
            },
            synchronize: true,
            ...connectionOptionsOverrides as Partial<SqliteConnectionOptions>,

        }

        return dsOptions

    } else {

        const
            host =      process.env.DATABASE_HOST,
            port =     +process.env.DATABASE_PORT!,
            username =  process.env.DATABASE_USER,
            password =  process.env.DATABASE_PASSWORD,
            database =  process.env.DATABASE_NAME,
            certpath =  (process.env.DATABASE_SSL_CERTS_PATH || '').replace('$PWD', process.cwd())

        const dsOptions : PostgresConnectionOptions = {
            type: 'postgres',
            host, port, username, password, database,
            logging: ['error'],
            //...( certpath ? { ssl: {
            //    ca: fs.readFileSync(certpath+'/ca.crt').toString(),
            //    cert: fs.readFileSync(certpath+'/client.root.crt').toString(),
            //    key: fs.readFileSync(certpath+'/client.root.key').toString()
            //} } : {}),
            //timeTravelQueries: false,
            ...connectionOptionsOverrides as Partial<PostgresConnectionOptions>,
        }
            

        /*
        const dsOptions : CockroachConnectionOptions = {
            type: 'cockroachdb',
            host, port, username, password, database,
            logging: ['error'],
            ...( certpath ? { ssl: {
                ca: fs.readFileSync(certpath+'/ca.crt').toString(),
                cert: fs.readFileSync(certpath+'/client.root.crt').toString(),
                key: fs.readFileSync(certpath+'/client.root.key').toString()
            } } : {}),
            timeTravelQueries: false,
            ...connectionOptionsOverrides as Partial<CockroachConnectionOptions>,
        }
        */

        return dsOptions

    }

}

type DbEntitySchema<EntityType> = EntityTarget<EntityType>

export class DatabaseClient {

    private source: DataSource;

    constructor(entities?: MixedList<string | EntitySchema<any> | Function>){
        this.source = new DataSource({
            ...getConnectionOptions(),
            entities
        })
    }

    //TODO: handle reconnects (with async-lock)
    async connect(){ await this.source.initialize() }

    async close() { await this.source.destroy() }

    async save<EntityType extends Object>(schema: DbEntitySchema<EntityType>, entity: EntityType) {

        return await this.source.getRepository(schema).save(entity, { reload: true })

    }

    async saveMany<EntityType extends Object>(schema: DbEntitySchema<EntityType>, entities: EntityType[]) {
        
        return await this.source.getRepository(schema).save(entities, { reload: true })
        
    }

    async upsert<EntityType extends Object>(
        schema: DbEntitySchema<EntityType>,
        entity: QueryDeepPartialEntity<EntityType> | QueryDeepPartialEntity<EntityType>[],
        conflictPaths: {
            [P in keyof EntityType]?: true;
        }
    ) {

        return await this.source.getRepository(schema).upsert(entity, { upsertType: 'on-conflict-do-update', conflictPaths })

    }

    getRepository<EntityType extends Object>(entity: DbEntitySchema<EntityType>){

        return this.source.getRepository<EntityType>(entity)

    }

    async getOne<EntityType extends Object>(entity: EntityTarget<EntityType>, params: FindOneOptions<EntityType>): Promise<EntityType | null> {

        return await this.getRepository(entity).findOne(params)
        
    }

    async getMany<EntityType extends Object>(entity: DbEntitySchema<EntityType>, params: FindManyOptions<EntityType>): Promise<EntityType[]> {

        return await this.getRepository(entity).find(params)

    }

    async delete<EntityType extends Object>(entity: DbEntitySchema<EntityType>, params: FindOptionsWhere<EntityType>) {

        return await this.getRepository(entity).delete(params)

    }

    async updateMany<EntityType extends Object>(
        entity: DbEntitySchema<EntityType>,
        fields: QueryDeepPartialEntity<EntityType>,
        query: FindOptionsWhere<EntityType>
    ) {

        return await this.getRepository(entity).update(query, fields)

    }

    async count<EntityType extends Object>(entity: DbEntitySchema<EntityType>, condition: FindManyOptions<EntityType>) {

        return await this.getRepository(entity).count(condition)

    }
    async query<T = any>(queryString: string, params: any[] = []): Promise<T[]> {
        return await this.source.query(queryString, params);
    }
    get connection() { return this.source }

}
