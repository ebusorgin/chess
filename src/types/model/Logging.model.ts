
export interface IDistributedLogEntry {

    log_type: 'api' | 'ws';
    userId: string;

}

export interface IDistributedAPILogEntry extends IDistributedLogEntry {

    replica: string;
    error: Error | number;
    request: {
        method: string,
        path: string,
        data: {[key: string]: any}
    }
    time: number;
    timestamp: number

}

export interface IDistributedWSLogEntry extends IDistributedLogEntry {

    connectionId: string
    type: string
    message: {[key: string]: any} | null
    timestamp: number

}