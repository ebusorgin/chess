import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { WsClientAckMessage } from "../Acknowledgement.schema";


export const WsEventAckOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/ack',
    description: 'Delivery acknowledgement message from client to server. '+
        'When events are not ACKed and connection has been reset, server will preserve them for delivery within next connecton. '+
        'This allows to re-deliver real-time events that have been lost e.g. due to communication channel problems. '+
        'Sending ACK to each server message of `event` type is mandatory if an event was successfully delivered and processed by client!\n\n'+
        'ACK command is idempotent: subsequent ACK messages for the same event id received from client are allowed, but will do nothing '+
        'if an event has been already cleared from preservation queue',
    message: {
        name: 'ClientAckMessage',
        payload: WsClientAckMessage,
    }
}