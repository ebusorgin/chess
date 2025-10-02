import { Controller, Injectable, OnApplicationBootstrap } from "@nestjs/common";
import { AppRuntimeContextUser } from "../misc/AppContextUser.provider";
import { AsyncApiDocumentBuilder, AsyncApiModule, AsyncServerObject } from "nestjs-asyncapi";
import { WsCompositeEventsDeclaration } from "../../model/schema/asyncapi/events/Composite.schema";

let port = process.env.API_SERVER_WS_PORT,
    secure = process.env.API_SERVER_WSS_PORT,
    host = process.env.API_WS_EXTERNAL_HOST,
    path = process.env.API_WS_PATH

@Injectable()
@Controller()
export class AsyncAPIContextProvider 
extends AppRuntimeContextUser 
implements OnApplicationBootstrap {

    @WsCompositeEventsDeclaration()
    async onApplicationBootstrap() {
        const app = this.getRuntimeAppInstance()
        
        const asyncApiServer: AsyncServerObject = {
            url: `ws://${host}:${port}${path}`,
            protocol: 'websocket',
            description: 'Updates & events broker service',
            bindings: {},
        };
    
        const asyncAPISecureServer: AsyncServerObject = {
    
            url: `wss://${host}:${secure}${path}`,
            protocol: 'websocket',
            description: 'Updates & events broker service (SSL)',
            bindings: {},
    
        }
    
        const asyncApiOptions = new AsyncApiDocumentBuilder()
            .setTitle('Websocket Service')
            .setDescription('Websocket streaming service')
            .setVersion('')
            .setDefaultContentType('application/json')
            .addServer('api-server', asyncApiServer)
            
        if(secure) asyncApiOptions.addServer('api-server-secure', asyncAPISecureServer)
    
        const document = AsyncApiModule.createDocument(app, asyncApiOptions.build())

        this._html = await AsyncApiModule.composeHtml(document)

    }

    private _html: string = ''

    public get html(){ return this._html }

}