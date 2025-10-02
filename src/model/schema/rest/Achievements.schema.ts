import { ApiProperty } from "@nestjs/swagger";
import { IAchievementClientConfigEntry, IAchievementProgressEntry } from "../../../types/model/Achievements.model";
import { GenericAPISuccessResponse } from "./Generic.schema";


class APIAchievementConfigEntry implements IAchievementClientConfigEntry {

    @ApiProperty({
        type: Number,
        description: 'Unique achievement ID',
        example: 1
    })
    id!: number;

    @ApiProperty({
        type: String,
        description: 'Default achievement displayed name',
        example: 'First Step'
    })
    default_name!: string;

    @ApiProperty({
        type: String,
        description: 'Default achievement displayed caption',
        example: 'Win 1 online game'
    })
    default_caption!: string;

}

export class APIAchievementsConfigResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [APIAchievementConfigEntry],
        description: 'Achievements display config'
    })
    config!: APIAchievementConfigEntry[]

}

export class APIListAchievementsRequest {

    @ApiProperty({
        type: String,
        description: 'User ID for which to obtain list of achievements and progress. '+
        'Defaults to authenticated user\'s ID if not explicitly provided',
        required: false
    })
    userId?: string

}

class APIAchievementProgressEntrySchema 
implements Omit<IAchievementProgressEntry, 'userId'> {

    @ApiProperty({
        type: Number,
        description: 'Achievement identifier',
        example: 1
    })
    achievement_id!: number;

    @ApiProperty({
        type: Number,
        description: 'Progress value for an achievement entry',
        example: 0
    })
    value!: number;

    @ApiProperty({
        type: Number,
        description: 'Required progress value to unlock an achievement',
        example: 1
    })
    goal!: number;

    @ApiProperty({
        type: Boolean,
        description: 'Whether an achievement has been unlocked by a user',
        example: false
    })
    unlocked!: boolean;

    @ApiProperty({
        type: Number,
        description: 'Timestamp of when achievement progress has been updated. '+
        'Changes every time it\'s progress increments until achievement becomes unlocked, remains unchanged after',
        example: Date.now()
    })
    updatedAt!: number;

    @ApiProperty({
        type: String,
        description: 'Default achievement title',
        example: 'First Step'
    })
    default_name!: string;

    @ApiProperty({
        type: String,
        description: 'Default achievement caption',
        example: 'Win 1 online game'
    })
    default_caption!: string;

}

export class APIListAchievementsResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [APIAchievementProgressEntrySchema],
        description: 'List of player\'s achievements (both unlocked and in progress)'
    })
    list!: APIAchievementProgressEntrySchema[]

}