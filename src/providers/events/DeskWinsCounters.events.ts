import { Subject } from "rxjs"
import { EventMessagingInterface } from "./Common"


interface DeskWinsCounterUpdateMessage {

    userId: number
    wins: number

}

const DeskWins = new Subject<DeskWinsCounterUpdateMessage>()

export class DeskWinsCountersUpdateMessaging 
implements EventMessagingInterface<DeskWinsCounterUpdateMessage> {

    subscribe(listener: (message: DeskWinsCounterUpdateMessage) => Promise<void>): ({ unsubscribe: () => void }) {
        return DeskWins.subscribe(listener)
    }

    send(message: DeskWinsCounterUpdateMessage): this {
        DeskWins.next(message)
        return this
    }

}