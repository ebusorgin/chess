

export interface IFriendRequest {

    from: number
    to: number
    iat: number

}

export interface IFriendship {

    userId: number
    with: number
    createdAt: number

}

export interface IProfileFriendshipStatus {

    isFriend: boolean
    requested: 'in' | 'out' | 'none'

}

export interface IAutoFriendRemovalRequest {

    userId: number
    withUserId: number

}