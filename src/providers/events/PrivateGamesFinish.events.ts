import { Subject } from "rxjs"
import { ChessGameFinishResult } from "../../types/events/event_types/GameFinished.event"
import { EventMessagingInterface } from "./Common"

interface PrivateGameFinishMessage {

    gameId: number
    userId: number
    result: ChessGameFinishResult

}

const PrivateGamesFinish = new Subject<PrivateGameFinishMessage>()

export class PrivateGamesFinishResultMessaging
implements EventMessagingInterface<PrivateGameFinishMessage> {

    subscribe(listener: (message: PrivateGameFinishMessage) => Promise<void>): ({ unsubscribe: () => void }) {
        return PrivateGamesFinish.subscribe(listener)
    }

    send(message: PrivateGameFinishMessage): this {
        PrivateGamesFinish.next(message)
        return this
    }

}