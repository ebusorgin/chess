
import { Logger, QueryRunner } from 'typeorm';

export class DbQueryLoggerExplicitParams implements Logger {

    constructor(
        private options?: {
            logTransactions?: boolean,
            logSavepoints?: boolean,
            ignoreSelectQueries?: boolean
        }
    ){}

    log(level: 'log' | 'info' | 'warn', message: any, queryRunner?: QueryRunner) {

    }

    logQuery(query: string, parameters?: any[]) {
        if((this.options && this.options.ignoreSelectQueries) && query.match(/(SELECT)/)) return;
        if(!(this.options && this.options.logSavepoints) && query.match(/(SAVEPOINT)/)) return;
        if(!(this.options && this.options.logTransactions) && query.match(/(TRANSACTION)|(COMMIT)/)) return;
        if (!query.trim().endsWith(';')) {
            query += ';';
        }
        const formattedQuery = this.formatQueryWithParams(query, parameters);
        console.log(formattedQuery);
    }

    logQueryError(error: string, query: string, parameters?: any[]) {
        // Embed parameters into the query
        const formattedQuery = this.formatQueryWithParams(query, parameters);
        throw new Error(`Query Error: ${error}; Query: ${formattedQuery}`)
    }

    logQuerySlow(duration: number, query: string, parameters?: any[]) {
        // Embed parameters into the query
        
    }

    logSchemaBuild(message: string) {
        
    }

    logMigration(message: string) {
        
    }

    private formatQueryWithParams(query: string, parameters?: any[]): string {
        if (!parameters || parameters.length === 0) {
            return query;
        }

        // Replace placeholders with actual values
        let formattedQuery = query;
        parameters.forEach((param, index) => {
            const placeholder = `$${index + 1}`;
            const value = this.formatParam(param);
            formattedQuery = formattedQuery.replace(placeholder, value);
        });

        return formattedQuery;
    }

    private formatParam(param: any): string {
        if (param === null || param === undefined) {
            return 'NULL';
        }
        if (typeof param === 'string') {
            return `'${param.replace(/'/g, "''")}'`;
        }
        if (typeof param === 'number' || typeof param === 'boolean') {
            return param.toString();
        }
        return param.toString(); // Fallback for other types
    }
}
