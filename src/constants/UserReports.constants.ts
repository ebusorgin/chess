import { UserRestrictionAppliedTo, UserRestrictionType } from "../types/model/UserRestrictions.model"


export const USER_REPORT_MAX_SUBJECT_LEN = 256

export const USER_REPORT_MAX_TYPE_LEN = 64

export const USER_REPORT_MAX_MESSAGE_LEN = 1024

export const USER_REPORT_MAX_METADATA_LEN = 4096

export const AUTO_RESTRICTION_ON_REPORT_TYPES : string[] = ['complaint']

export const AUTO_RESTRICTION_ON_REPORT : {

    [subject: string]: {
        applied_to: UserRestrictionAppliedTo[],
        restriction_type: UserRestrictionType[],
        period: number
    }

} = {

    'avatar': {
        applied_to: ['ext_uid', 'user_id'],
        restriction_type: ['avatar_change'],
        period: 86_400_000 * 30 // 30 days
    },
    'user': {
        applied_to: ['ext_uid', 'user_id'],
        restriction_type: ['ban'],
        period: 86_400_000 * 30 // 30 days
    }

}

export const AUTO_REMOVE_FRIENDSHIP_REPORT_TYPES = ['complaint']

export const AUTO_REMOVE_FRIENDSHIP_SUBJECT_TYPES = ['avatar', 'user']