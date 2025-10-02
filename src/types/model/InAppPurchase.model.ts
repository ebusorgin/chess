

export interface IInAppSubscription {

    app_user_id: string
    type: string
    purchase_id: string
    iat: number
    expiry: number

}

export interface IIAPTransactionLogEntry {

    app_user_id: string
    event_type: string
    event_id: string
    iat: number

}