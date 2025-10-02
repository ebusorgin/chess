import { IRatingEntry } from "../../types/model/Ratings.model"

export type LeaderboardEntryDTO = (Omit<IRatingEntry, 'mode'> & {
    position: number,
    highlight?: boolean
})

export type LeaderboardDTO = LeaderboardEntryDTO[]