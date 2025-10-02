import {
    Injectable,
    NestInterceptor,
    ExecutionContext,
    CallHandler,
    HttpStatus,
    UseInterceptors,
    SetMetadata,
    OnModuleInit,
    OnModuleDestroy,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, of } from 'rxjs';
import { RateLimitResponse } from '../../model/schema/rest/Generic.schema';

const DEFAULT_RATE_LIMIT_TIME_WINDOW = 60_000; // 60s
const DEFAULT_INACTIVITY_CLEANUP_THRESHOLD = 3_600_000; // 1 hour

@Injectable()
export class RateLimitInterceptor implements NestInterceptor, OnModuleInit, OnModuleDestroy {

    private requests: Map<string, number[]> = new Map();

    constructor(private reflector: Reflector){}

    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {

        if(!+process.env.API_DISABLE_RATELIMITS!) return next.handle()

        const rateLimit = this.reflector.get<{ r: number; w: number }>(
            'rate_limit',
            context.getHandler(),
        );

        if(!rateLimit) return next.handle()

        const request = context.switchToHttp().getRequest();
        const forwarded = request.headers['x-forwarded-for'] || request.headers['x-real-ip'];
        const auth = request.headers['authorization'];
        const user = 
            auth ? auth :
            forwarded ? forwarded.split(',')[0].trim()
            : undefined;

        if(!user) return next.handle()

        const handler = context.getHandler();
        const controller = context.getClass();
        const methodPath = `${controller.name}#${handler.name}`; // Create a unique key for the method
        const { r, w } = rateLimit;
    
        // Create a unique key combining IP and method path
        const key = `${user}:${methodPath}`;

        if (!this.requests.has(key)) {
            this.requests.set(key, []);
        }

        const now = Date.now();
        const timestamps = this.requests.get(key)!.filter(timestamp => now - timestamp < w);

        if (timestamps.length >= r) {
            
            const retryIn = w - (now - timestamps[0]);

            const response = context.switchToHttp().getResponse();
            response.status(HttpStatus.TOO_MANY_REQUESTS)
                .json({ success: false, error: 'Rate limited', retryIn })
            return of(null);
        }
    
        timestamps.push(now);
        this.requests.set(key, timestamps);
    
        return next.handle();

    }

    private cleanupInterval?: NodeJS.Timeout;

    onModuleInit() {
        // Start the cleanup interval when the module initializes
        this.cleanupInterval = setInterval(() => this.cleanupInactiveClients(), 60000); // Run every minute
    }
    
    onModuleDestroy() {
        // Clear the interval when the module is destroyed to prevent memory leaks
        if(this.cleanupInterval) clearInterval(this.cleanupInterval);
    }
    
    private cleanupInactiveClients() {
        const now = Date.now();
        const inactivityThreshold = DEFAULT_INACTIVITY_CLEANUP_THRESHOLD; // 1 hour

        for (const [key, timestamps] of this.requests.entries()) {
            // Remove the key if all timestamps are older than the inactivity threshold
            if (timestamps.every(timestamp => now - timestamp > inactivityThreshold)) {
                this.requests.delete(key);
            }
        }
    }

}

export const RateLimit = (amount: number, timeWindow: number = DEFAULT_RATE_LIMIT_TIME_WINDOW) : MethodDecorator =>
<T>(target: Object, propertyKey: string | symbol, descriptor: TypedPropertyDescriptor<T>) => {
    SetMetadata('rate_limit', { r: amount, w: timeWindow })(target, propertyKey, descriptor)
    RateLimitResponse(amount, timeWindow)(target, propertyKey, descriptor)
    UseInterceptors(RateLimitInterceptor)(target, propertyKey, descriptor)
}