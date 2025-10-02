import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { WsAuthRequestClientMessage } from "../AuthFlowTypes.schema";


export const WsAuthOperation : AsyncApiSpecificOperationOptions = {
    channel: 'auth/request',
    description:
        'Send authorization token to server before initiating events exchange. '+
        'Can only perform one successful authentication per connection. '+
        'Server can deliver events and receive other messages from clients only after authorization.',
    message: {
        name: 'AuthRequestClientMessage',
        payload: WsAuthRequestClientMessage
    }
}