import { IProfile } from "../Profile.model";


export interface IFriendRequestNotification {

    from: IProfile
    accepted: boolean
    rejected: boolean

}

export interface IFriendAcceptedNotification {

    from: IProfile

}