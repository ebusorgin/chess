import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { WsBadRequestServerMessage } from "../AuthFlowTypes.schema";


export const WsBadRequestOperation : AsyncApiSpecificOperationOptions = {
    channel: 'bad_request',
    description: 'Client have sent bad packet. This means that server cannot recognize a message type '+
                'from `type` property or is not ready to receive messages of that type yet',
    message: {
        name: 'BadRequestServerMessage',
        payload: WsBadRequestServerMessage
    }
}