import { Subject } from "rxjs";
import { IFriendRequest } from "../../types/model/Friendships.model";
import { EventMessagingInterface } from "./Common";
import { IProfile } from "../../types/model/Profile.model";

interface FriendRequestMessage extends IFriendRequest {

    fromProfile: IProfile

}

const FriendRequests = new Subject<FriendRequestMessage>()

export class FriendRequestsMessaging
implements EventMessagingInterface<FriendRequestMessage> {

    subscribe(listener: (message: FriendRequestMessage) => Promise<void>): ({ unsubscribe: () => void; }) {
        return FriendRequests.subscribe(listener)
    }

    send(message: FriendRequestMessage): this {
        FriendRequests.next(message)
        return this
    }
    
}

interface FriendshipResponseMessage {

    fromProfile: IProfile,
    byProfile: IProfile,
    by: number,
    action: 'accept' | 'reject' | 'remove'

}

const FriendResponses = new Subject<FriendshipResponseMessage>()

export class FriendResponsesMessaging
implements EventMessagingInterface <FriendshipResponseMessage> {

    subscribe(listener: (message: FriendshipResponseMessage) => Promise<void>): ({ unsubscribe: () => void; }) {
        return FriendResponses.subscribe(listener)
    }

    send(message: FriendshipResponseMessage): this {
        FriendResponses.next(message)
        return this
    }

}