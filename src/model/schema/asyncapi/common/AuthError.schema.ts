import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { WsAuthErrorServerMessage } from "../AuthFlowTypes.schema";

export const WsAuthErrorOperation : AsyncApiSpecificOperationOptions = {
    channel: 'auth/error',
    description: 'User JWT token authorization error: invalid or missing auth token in message body',
    message: {
        name: 'AuthErrorServerMessage',
        payload: WsAuthErrorServerMessage
    }
}