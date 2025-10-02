import { IGameChatMessage } from "../../model/Chat.model";
import { GameEvent } from "../GameEvent.types";


export interface GameChatMessageEvent extends IGameChatMessage {

}

export type GameChatMessageEventType = GameEvent<'game_message', GameChatMessageEvent>