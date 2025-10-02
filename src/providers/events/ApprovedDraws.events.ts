import { Subject } from "rxjs"
import { EventMessagingInterface } from "./Common"
import { ChessGameMode } from "../../types/model/ChessGame.model"


interface ApprovedDrawMessage {

    users: number[]
    gameId: number
    mode: ChessGameMode

}

const ApprovedDraws = new Subject<ApprovedDrawMessage>()

export class ApprovedDrawsMessaging
implements EventMessagingInterface<ApprovedDrawMessage> {

    send(message: ApprovedDrawMessage): this {
        ApprovedDraws.next(message)
        return this
    }

    subscribe(listener: (message: ApprovedDrawMessage) => Promise<void>): ({ unsubscribe: () => void; }) {
        return ApprovedDraws.subscribe(listener)
    }

}