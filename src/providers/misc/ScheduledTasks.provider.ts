import { Injectable } from "@nestjs/common";
import { Queue, Worker } from 'bullmq'

const   host = process.env.CACHE_HOST!,
        port = +process.env.CACHE_PORT!

if(!host || !+port) throw new Error('Cache host and port must be set in environment variables')

const connection = { host, port }

/**
 * Patch console.warn to suppress Redis eviction policy warning
 */
const originalWarn = console.warn;

console.warn = (...args) => {
    if (typeof args[0] === 'string' && args[0].includes('allkeys-lru')) {
        return; // Suppress only the eviction warning
    }
    originalWarn(...args); // Keep other warnings
};

@Injectable()
export class ScheduledTasksManager {

    private static queues: { [key: string]: Queue } = {}

    private getQueue(jobName: string) {
        let queue = ScheduledTasksManager.queues[jobName]
        if(!queue) {
            queue = new Queue('stmjob_'+jobName, { connection })
            ScheduledTasksManager.queues[jobName] = queue
        }
        return queue
    }

    async setTimeout<JobParamsType extends Object = {}>(jobName: string, jobId: string, timeout: number, data?: JobParamsType){
        return await this.getQueue(jobName).add(jobName, data, {
            jobId: '_'+jobId, delay: timeout,
        })
    }

    async clearTimeout(jobName: string, jobId: string){
        return await this.getQueue(jobName).remove('_'+jobId)
    }

    subscribe<JobParamsType extends Object = {}>(jobName: string, callback: (data: JobParamsType) => Promise<void>){
        const worker = new Worker('stmjob_'+jobName, async (job) => {
            const data = job.data as JobParamsType
            await callback(data)
        }, { connection })
        return { unsubscribe: async () => await worker.close() }
    }

}