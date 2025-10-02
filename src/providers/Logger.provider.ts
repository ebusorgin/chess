import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { join } from "path";
import { appendFileSync, existsSync, mkdirSync } from "fs";
import moment from "moment/moment";
import {CacheClient} from "../modules/CacheClient.module";
import { IDistributedAPILogEntry, IDistributedLogEntry, IDistributedWSLogEntry } from "../types/model/Logging.model";
import {LOG_API_CHANNEL, LOG_WS_CHANNEL} from "../constants/Channels.constants";
import { formatApiLogMessage, formatWsLogMessage } from "../modules/helpers/LogFormatting.helpers";

@Injectable()
export class LoggerProvider implements OnApplicationBootstrap, OnApplicationShutdown {
    private cacheClient = new CacheClient();
    private subs: { cancel: () => void }[] = []


    async onApplicationBootstrap() {

        this.subs = await Promise.all([
            this.cacheClient.subscribe(LOG_API_CHANNEL, this.writeLog.bind(this)),
            this.cacheClient.subscribe(LOG_WS_CHANNEL, this.writeLog.bind(this))
        ])
    }

    async onApplicationShutdown(signal?: string) {
        this.subs.map(sub => sub.cancel())
    }

    private writeLog(message: IDistributedLogEntry) {
        const logPath = this.getRequestsLogPath(message.userId,message.log_type);
        if (!existsSync(logPath)) mkdirSync(logPath, { recursive: true });
        const logFile = join(logPath, `${message.log_type}.log`);
        const format = message.log_type === 'api' ? formatApiLogMessage : formatWsLogMessage;

        appendFileSync(logFile, format(message as (IDistributedAPILogEntry & IDistributedWSLogEntry)) + "\n");
    }

    private getRequestsLogPath(userId: string, log_type: IDistributedLogEntry['log_type']): string {
        return join("log", log_type, moment().format("YYYY-MM-DD"), userId.toString());
    }
}
