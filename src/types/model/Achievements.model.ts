

export interface IAchievementsConfigEntry {

    id: number
    default_name: string
    default_caption: string
    handler: string
    trigger_at: number

}

export type IAchievementClientConfigEntry = Omit<IAchievementsConfigEntry, 'handler' | 'trigger_at'>

export interface IAchievementProgressEntry {

    userId: number
    achievement_id: number
    value: number
    goal: number
    unlocked: boolean
    updatedAt: number

}

export interface IAchievementProgressEntryWithCaptions extends IAchievementProgressEntry {

    default_name: string
    default_caption: string

}

export interface AchievementProgressMessage {
    userId: number
    handler: string
    progress: number
    type: 'add' | 'set'
}