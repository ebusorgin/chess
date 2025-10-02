import { IChatMessage } from "../../model/Chat.model";
import { IProfile } from "../../model/Profile.model";
import { GameEvent } from "../GameEvent.types";


export interface ChatMessageEvent extends IChatMessage {

    id: number
    profile: IProfile

}

export type ChatMessageEventType = GameEvent<'chat_message', ChatMessageEvent>