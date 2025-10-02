import { Controller, Get, HttpStatus, Req, Res } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { Request, Response } from "express";
import { join } from "path";
import { createReadStream, existsSync, mkdirSync } from "fs";
import { CacheClient } from "../../modules/CacheClient.module";
import * as readline from "readline";
import moment from "moment";
import { APILogRestRequest, APILogWSRequest } from "../../model/schema/rest/Logging.schema";
import { IDistributedAPILogEntry, IDistributedLogEntry, IDistributedWSLogEntry } from "../../types/model/Logging.model";
import {LOG_API_CHANNEL, LOG_WS_CHANNEL} from "../../constants/Channels.constants";
import { formatApiLogMessage, formatWsLogMessage } from "../../modules/helpers/LogFormatting.helpers";

@Controller("log")
@ApiExcludeController()
export class LogStreamingController {
    private cacheClient = new CacheClient();

    constructor(){}

    @Get("ws")
    async createWsLogfileStream(@Req() request: Request, @Res() response: Response) {
        return this.createLogStream(request, response, "ws");
    }

    @Get("api")
    async createApiLogfileStream(@Req() request: Request, @Res() response: Response) {
        return this.createLogStream(request, response, "api");
    }

    private async createLogStream(request: Request, response: Response, type: "api" | "ws") {
        const { pass, userId, lines } = request.query as unknown as APILogWSRequest | APILogRestRequest,
            secret = process.env.LOG_STREAMING_SECRET!;

        if (!secret || secret !== pass) {
            return response.status(HttpStatus.FORBIDDEN).json({ success: false, error: "Access denied" });
        }

        const userIdNum = Number(userId);
        if (isNaN(userIdNum) || userIdNum <= 0) {
            return response.status(HttpStatus.BAD_REQUEST).json({ success: false, error: "Invalid user ID" });
        }
        const userIdStr = userIdNum.toString();
        const logFileDir = this.getMessageLogPath(userIdStr, type);
        const logFilePath = join(logFileDir, `${type}.log`);

        response.setHeader("Content-Type", "text/plain");
        response.setHeader("Transfer-Encoding", "chunked");
        response.flushHeaders();

        if (!existsSync(logFileDir)) mkdirSync(logFileDir, { recursive: true });
        console.log("API!!!", pass, userId, lines,type,logFileDir,existsSync(logFileDir));
        try {
            const fileContent = await this.readLastUserLines(logFilePath, +(lines || "50"));
            response.write(fileContent + "\n");
        } catch (error) {
            console.error("Error reading log file:", error);
            response.write("Error reading log file\n");
        }

        const channel = type === "api" ? LOG_API_CHANNEL : LOG_WS_CHANNEL;
        const format = type === 'api' ? formatApiLogMessage : formatWsLogMessage;
        const logHandler = (message: IDistributedLogEntry) => {
            if (
                String(message.userId) === userIdStr &&
                message.log_type === type &&
                !response.writableEnded
            ) {
                response.write(format(message as (IDistributedAPILogEntry & IDistributedWSLogEntry)) + "\n");
            }
        };


        const subscription = await this.cacheClient.subscribe<IDistributedLogEntry>(channel, logHandler);


        const cleanup = () => {
            subscription.cancel();
            response.end();
        };

        response.on("close", cleanup);
        response.on("error", (err) => {
            console.error("Error in streaming response:", err);
            cleanup();
        });
    }

    private getMessageLogPath(userId: string, type: "api" | "ws"): string {
        return join("log", type, moment().format("YYYY-MM-DD"), userId.toString());
    }

    private async readLastUserLines(filePath: string,  numberOfLines: number): Promise<string> {
        return new Promise<string>((resolve, reject) => {
            if (!existsSync(filePath)) return resolve("");

            const lines: string[] = [];
            const stream = createReadStream(filePath, { encoding: "utf8" });
            const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

            rl.on("line", (line) => {
                    lines.push(line);
                    if (lines.length > numberOfLines) lines.shift();
            });

            rl.on("close", () => resolve(lines.join("\n")));
            rl.on("error", reject);
        });
    }
}
