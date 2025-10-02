import { ChessGamePosition } from "../../model/ChessGame.model";
import { IGameClockData } from "../../model/GameClock.model";
import { GameEvent } from "../GameEvent.types";


export interface GameClockUpdateEvent extends IGameClockData<ChessGamePosition> {
    gameId: number
}

export type ChessClockUpdateEventType = GameEvent<'clock', GameClockUpdateEvent>