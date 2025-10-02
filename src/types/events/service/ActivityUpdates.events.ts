

export interface IUserActivityUpdate {

    userId: number
    connectionId: string
    type: 'online' | 'offline'

}

export interface IUserActivityData {

    userId: number
    lastOnline: number
    createdAt: number
    now: boolean

}