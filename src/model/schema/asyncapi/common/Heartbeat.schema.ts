import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";
import { WEBSOCKET_HEARTBEAT_INTERVAL } from "../../../../constants/ConnectionControl.constants";
import { WsHeartbeatServerMessage } from "../Heartbeat.schema";


export const WsHeartbeatOperation : AsyncApiSpecificOperationOptions = {
    channel: 'heartbeat',
    description: 'Connection control message, periodically delivered from server to client to identify connection '+
        'as still capable of transferring data. Transmission starts after successful auth.\n\n'+
        'Expected behavior of a client application is to force shutdown and re-establish a connection when this message appears '+
        'not to be delivered for certain amount of time (heartbeat stopped = connection is dead). '+
        'Usable for discovery and fix of connection problems on channel layer (e.g. route disrupton on ISP side), '+
        'while an application considers a connection still open.\n\n'+
        'Interval is currently '+WEBSOCKET_HEARTBEAT_INTERVAL+'ms. Also, server proposes heartbeat absence timeout in this message (`exp`), '+
        'so it\'s considered best to rely on this value instead of hardcoding it into client app.\n\n'+
        'To calculate heartbeat timeout on client application, it should be considered to include possible network latency overhead '+
        'and find a consensus between shortest delay possible before closing '+
        'a connection, and user experience for users whos network connection is just generally slow.',
    message: {
        name: 'ServerHeartbeatMessage',
        payload: WsHeartbeatServerMessage
    }
}