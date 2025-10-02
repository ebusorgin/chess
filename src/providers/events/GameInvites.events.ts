import { Subject } from "rxjs";
import { IProfile } from "../../types/model/Profile.model";
import { EventMessagingInterface } from "./Common";


interface GameInviteMessage {

    fromProfile: IProfile
    to: number
    token: string
    action: 'create' | 'accept' | 'reject'

}

const GameInvites = new Subject<GameInviteMessage>()

export class GameInvitesMessaging implements EventMessagingInterface<GameInviteMessage> {

    subscribe(listener: (message: GameInviteMessage) => Promise<void>): ({ unsubscribe: () => void; }) {
        return GameInvites.subscribe(listener)
    }

    send(message: GameInviteMessage): this {
        GameInvites.next(message)
        return this
    }

}