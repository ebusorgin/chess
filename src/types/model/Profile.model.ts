import { IUserActivityData } from "../events/service/ActivityUpdates.events"


export interface IProfile {

    userId: number
    displayName: string
    bio: string
    avatar: string
    country: string
    hidden: boolean

}

export interface IExtendedProfile {

    profile: IProfile
    rating: number
    activity: Omit<IUserActivityData, 'userId' | 'createdAt'>
    hasSubscription: boolean
    createdAt: number

}

export interface IProfileSetting {

    userId: number
    name: string
    value: string

}

export type ProfileSettingKey = 

| 'allowNotifications'
| 'allowVibration'
| 'allowSound'

| 'allowChat'
| 'allowChallenges'

| 'showRecentGames'
| 'showAwards'
| 'showFriends'

| 'timezone'

export type ProfileSettingValue = 'always' | 'friends' | 'never' | string

export const SupportedProfileSettingsMap : {[key in ProfileSettingKey]: ProfileSettingValue[] | ProfileSettingValue} = {

    allowNotifications: ['always', 'never'],
    allowVibration: ['always', 'never'],
    allowSound: ['always', 'never'],

    allowChat: ['always', 'friends', 'never'],
    allowChallenges: ['always', 'friends', 'never'],
    showRecentGames: ['always', 'friends', 'never'],
    showAwards: ['always', 'friends', 'never'],
    showFriends: ['always', 'friends', 'never'],

    timezone: 'Numeric timzone offset in minutes relative to UTC+0, stringified'

}