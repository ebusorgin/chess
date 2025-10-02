import { ApiProperty } from "@nestjs/swagger";
import { IAchievementNotification } from "../../../../../types/model/notifications/AchievementNotification.model";


export class APIAchievementNotificationSchema
implements IAchievementNotification {

    constructor(
        id: number,
        default_name: string,
        default_caption: string
    ){
        this.id = id
        this.default_name = default_name
        this.default_caption = default_caption
    }

    @ApiProperty({
        type: Number,
        description: 'Achievement identifier',
        example: 1
    })
    id!: number

    default_name!: string;

    default_caption!: string;

}