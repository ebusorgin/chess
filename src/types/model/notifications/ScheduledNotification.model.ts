

export interface IScheduledNotification {

    recipients: number[]
    iat: number
    dev?: string
    includeOnlineUsers?: boolean
    includePaidUsers?: boolean

}

export interface IScheduledTextNotification extends IScheduledNotification {

    title: string
    body: string
    
}

export interface IScheduledDataNotification<DataType extends {[key: string]: any} = {[key: string]: any}> extends IScheduledNotification {

    data: DataType

}

type RecurringNotificationPeriodType = 'daily' | 'weekly'

export interface IRecurringNotificationScheduleConfigEntry {

    handler: string
    time_interval: RecurringNotificationPeriodType
    time_offset: number
    content: { title: string, body: string } | { data: {[key: string]: any} }

}

export interface IRecurringNotificationStatus {

    userId: number // id of the notification receiver user
    handler: string // name of the handler function for generating a notification data
    last_run: number // timestamp of last run in milliseconds
    relative_tz_offset: number // timezone offset in minutes relative to UTC

}