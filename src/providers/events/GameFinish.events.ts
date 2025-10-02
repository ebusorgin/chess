import { Subject } from "rxjs"
import { IChessGameStatus } from "../../types/model/ChessGame.model"
import { EventMessagingInterface } from "./Common"
import { ChessGameFinishReason } from "../../types/events/event_types/GameFinished.event"


interface GameFinishMessage {

    gameId: number
    status: Omit<IChessGameStatus, 'gameId' | 'updatedAt'>
    reason: ChessGameFinishReason

}

const GameFinishUpdates = new Subject<GameFinishMessage>

export class GameFinishMessaging
implements EventMessagingInterface<GameFinishMessage> {

    subscribe(listener: (message: GameFinishMessage) => Promise<void>): ({ unsubscribe: () => void }) {
        return GameFinishUpdates.subscribe(listener)
    }

    send(message: GameFinishMessage): this {
        GameFinishUpdates.next(message)
        return this
    }

}