import { Module } from "@nestjs/common";

import { LoggerProvider } from "../../providers/Logger.provider";
import {LogStreamingController} from "../../controllers/logging/LogStreaming.controller";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";

@Module({
    imports: [],
    providers: [
        ServiceConfigurationProvider,
        LoggerProvider,
    ],
    controllers:[LogStreamingController]
})
export class LoggerModule {}
