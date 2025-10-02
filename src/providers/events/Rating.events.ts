import { Subject } from "rxjs";
import { EventMessagingInterface } from "./Common";
import { ChessGameMode } from "../../types/model/ChessGame.model";

export type RatingUpdateMessage = {
    userId: number
    gameId: number
    mode: ChessGameMode
    value: number
    stars: number
}

const RatingUpdates = new Subject<RatingUpdateMessage>()

export class RatingUpdatesMessaging
implements EventMessagingInterface<RatingUpdateMessage> {

    subscribe(listener: (message: RatingUpdateMessage) => Promise<void>): ({ unsubscribe: () => void; }) {
        return RatingUpdates.subscribe(listener)
    }

    send(message: RatingUpdateMessage): this {
        RatingUpdates.next(message)
        return this
    }

}