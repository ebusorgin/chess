import { Module } from "@nestjs/common";
import { AsyncAPIController } from "../../controllers/doc/AsyncAPI.controller";
import { AsyncAPIContextProvider } from "../../providers/doc/AsyncAPIContext.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";


@Module({
    controllers: [
        AsyncAPIController,
    ],
    providers: [
        ServiceConfigurationProvider,
        AsyncAPIContextProvider
    ]
})
export class WebsocketDocService {}