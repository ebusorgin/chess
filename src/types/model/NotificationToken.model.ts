

export interface INotificationToken {

    userId: number
    type: string // fcm, vapid or other
    value: string // an actual token
    updatedAt: number // timestamp of last update

}