import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import { decode } from "jsonwebtoken";
import { Observable, tap } from "rxjs";
import { getReplicaName } from "../../modules/helpers/Replication.helpers";
import {CacheClient} from "../../modules/CacheClient.module";
import {IDistributedAPILogEntry} from "../../types/model/Logging.model";
import {LOG_API_CHANNEL} from "../../constants/Channels.constants";

const currentReplica = getReplicaName()

@Injectable()
export class UserAPIRequestsLogger
implements NestInterceptor {
    cacheClient = new CacheClient();

    private produceLogEntry(userId: string, request: any, response: any, error: any, since: number){

        this.cacheClient.publish<IDistributedAPILogEntry>(LOG_API_CHANNEL, {
            log_type: 'api',
            userId,
            replica: currentReplica,
            error: error || response.statusCode,
            request:{
                method:request.method,
                path:request.path,
                data: request.method.toLowerCase() == 'get' ? request.query : request.body
            },
            time: Date.now() - since,
            timestamp: Date.now()
        })



    }

    intercept(context: ExecutionContext, next: CallHandler<any>): Observable<any> | Promise<Observable<any>> {
        if(!+(process.env.LOG_API || 0)) return next.handle()

        const start = Date.now()

        const request = context.switchToHttp().getRequest();
        const response = context.switchToHttp().getResponse();

        const auth = (request.headers['authorization'] as string || '').replace(/^Bearer\s*/, '')
        if(auth == '') return next.handle()

        const { userId } = decode(auth) as { userId: string }

        if(!userId) return next.handle()

        return next.handle().pipe(
            tap({
                next: () => {

                    this.produceLogEntry(userId, request, response, undefined, start)
                
                },
                error: (error) => {

                    this.produceLogEntry(userId, request, response, error, start)

                }
            })
        )
        
    }

}