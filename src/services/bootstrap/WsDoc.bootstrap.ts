import { NestFactory } from "@nestjs/core"
import { WebsocketDocService } from "../apps/WSDoc.module"
import { AppRuntimeContextUser } from "../../providers/misc/AppContextUser.provider"

export const startWsDocServer = async() => {

    const app = await NestFactory.create(WebsocketDocService)
    AppRuntimeContextUser.register(app)
    const wsdoc_port = process.env.API_WS_DOC_PORT || 4083
    await app.listen(wsdoc_port)

}