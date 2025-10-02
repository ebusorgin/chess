
export type UserRestrictionType = 
| 'ban'
| 'username_change'
| 'avatar_change'
| 'chat'

export const SupportedUserRestrictionTypes : UserRestrictionType[] = [
    'ban',
    'username_change',
    'avatar_change',
    'chat'
]

export type UserRestrictionAppliedTo =
| 'user_id' // internal user ID
| 'ext_uid' // external auth user ID (e.g. Firebase UID)
| 'ip' // ip address

export interface IUserRestriction {

    type: UserRestrictionType
    applied_to: UserRestrictionAppliedTo
    target: string
    iat: number
    expiry: number
    issued_by: string

}

export interface IRestrictionInitiatorWhitelistEntry {

    userId: number

}