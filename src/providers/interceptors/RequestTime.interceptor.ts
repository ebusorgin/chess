import { Injectable, NestInterceptor, ExecutionContext, CallHandler, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AppMetricsDispatcher } from '../MetricsCollector.provider';

const TRACKING_PERIOD = 60_000; // 1 min

@Injectable()
export class ExecutionTimeLogger implements NestInterceptor, OnModuleInit, OnModuleDestroy {

    private metrics: AppMetricsDispatcher

    constructor(){
        this.metrics = new AppMetricsDispatcher()
    }

    private trackExecTime(key: string, ms: number) {

        this.metrics.hit('request_time_cnt', key, 'add', 1, TRACKING_PERIOD)
        this.metrics.hit('request_time_min', key, 'min', ms, TRACKING_PERIOD)
        this.metrics.hit('request_time_max', key, 'max', ms, TRACKING_PERIOD)
        this.metrics.hit('request_time_avg', key, 'avg', ms, TRACKING_PERIOD)

    }

    //TODO: restore from cache
    async onModuleInit() {
        await this.metrics.init()
    }

    //TODO: save to cache
    async onModuleDestroy() {
        await this.metrics.destroy()
    }

    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {

        const now = Date.now()
        
        return next
            .handle()
            .pipe(
                tap(() => {
                    const request = context.switchToHttp().getRequest(),
                        method = request.method,
                        url = request.path,
                        timeTaken = Date.now() - now,
                        key = `${method} ${url}`
                    
                    this.trackExecTime(key, timeTaken)
                }),
            );

    }

}

