import { IProfile } from "../Profile.model";


export interface IGameInviteNotification {

    from: IProfile
    to: number
    token: string
    accepted: boolean
    rejected: boolean

}