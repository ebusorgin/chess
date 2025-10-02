import { Subject } from "rxjs";
import { EventMessagingInterface } from "./Common";
import { ChessGameFinishResult } from "../../types/events/event_types/GameFinished.event";

type MatchmakingGameFinishMessage = {
    gameId: number
    userId: number
    result: ChessGameFinishResult
}

const FinishedMMGames = new Subject<MatchmakingGameFinishMessage>()

export class MatchmakingFinishResultMessaging
implements EventMessagingInterface<MatchmakingGameFinishMessage> {

    send(message: MatchmakingGameFinishMessage): this {
        FinishedMMGames.next(message)
        return this
    }

    subscribe(listener: (message: MatchmakingGameFinishMessage) => Promise<void>): ({ unsubscribe: () => void; }) {
        return FinishedMMGames.subscribe(listener)
    }

}