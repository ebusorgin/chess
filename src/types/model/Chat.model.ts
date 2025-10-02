

export interface IChatRoom {

    createdBy: number
    createdAt: number
    updatedAt: number

}

export interface IChatMember {

    roomId: number
    userId: number
    joinedAt: number
    lastSeenMessageId: number
    blocked: boolean

}

export interface IChatMessage {

    chatId: number
    from: number
    iat: number
    content: string

}

export interface IGameChatMessage {

    gameId: number
    from: number
    type: string
    iat: number

}