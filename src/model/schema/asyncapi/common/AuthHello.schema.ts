import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { WsServerHelloMessage } from "../AuthFlowTypes.schema";


export const WsAuthHelloOperation : AsyncApiSpecificOperationOptions = {
    channel: 'auth/hello',
    description: 'Server responds with `hello` message on successful auth. Identifies a connection as ready for events exchange',
    message: {
        name: 'ServerHelloMessage',
        payload: WsServerHelloMessage
    }
}