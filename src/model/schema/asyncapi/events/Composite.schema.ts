import { AsyncApiPub, AsyncApiSub } from "nestjs-asyncapi"
import { WsGameMoveOperation } from "./GameMoves.schema";
import { WsGameFinishedOperation } from "./GameFinished.schema";
import { WsGameCreatedOperation } from "./GameCreated.schema";
import { WsPlayerJoinedOperation } from "./PlayerJoined.schema";
import { WsOpponentRatingShiftOperation, WsRatingShiftOperation } from "./Rating.schema";
import { WsGameProgressOperation } from "./GameProgress.schema";
import { WsClockUpdateOperation } from "./GameClockUpdate.schema";
import { WsGameDrawDeclinedOperation, WsGameDrawRequestOperation } from "./GameDraws.schema";
import { WsAuthErrorOperation } from "../common/AuthError.schema";
import { WsEventAckOperation } from "../common/Acknowledgement.schema";
import { WsEventsOperation } from "./Common.schema";
import { WsHeartbeatOperation } from "../common/Heartbeat.schema";
import { WsAuthHelloOperation } from "../common/AuthHello.schema";
import { WsBadRequestOperation } from "../common/BadRequest.schema";
import { WsAuthOperation } from "../common/Auth.schema";
import { WsPlayerConnectedOperation } from "./PlayerConnected.schema";
import { WsPlayerDisconnectedOperation } from "./PlayerDisconnected.schema";
import { WsAppNotificationOperation } from "./AppNotification.schema";
import { WsGameMessageOperation } from "./GameChatMessage.schema";
import { WsChatMessageOperation } from "./ChatMessage.schema";

export const WsCompositeEventsDeclaration : () => MethodDecorator = () => (target, method, descriptor) => {

    AsyncApiPub(
        WsEventAckOperation,
        WsAuthOperation,
    )(target, method, descriptor)

    AsyncApiSub(
        WsAuthErrorOperation,
        WsEventsOperation,
        WsHeartbeatOperation,
        WsAuthHelloOperation,
        WsBadRequestOperation,
        WsGameMoveOperation,
        WsGameFinishedOperation,
        WsGameCreatedOperation,
        WsPlayerJoinedOperation,
        WsRatingShiftOperation,
        WsOpponentRatingShiftOperation,
        WsGameProgressOperation,
        WsClockUpdateOperation,
        WsGameDrawRequestOperation,
        WsGameDrawDeclinedOperation,
        WsPlayerDisconnectedOperation,
        WsPlayerConnectedOperation,
        WsAppNotificationOperation,
        WsGameMessageOperation,
        WsChatMessageOperation,
        
    )(target, method, descriptor);

}

