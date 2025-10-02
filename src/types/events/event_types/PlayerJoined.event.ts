import { ChessGamePosition } from "../../model/ChessGame.model"
import { IProfile } from "../../model/Profile.model"
import { GameEvent } from "../GameEvent.types"


export interface PlayerJoinedEvent {

    gameId: number
    userId: number
    profile: IProfile
    at: number
    playingAs: ChessGamePosition

}

export type PlayerJoinedEventType = GameEvent<'player_joined', PlayerJoinedEvent>