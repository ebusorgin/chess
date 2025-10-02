import { ApiProperty } from "@nestjs/swagger";
import { IUserActivityData } from "../../../types/events/service/ActivityUpdates.events";


export class APIUserOnlineTrackingSchema 
implements Omit<IUserActivityData, 'userId' | 'createdAt'> {

    @ApiProperty({
        type: Number,
        description: 'UTC timestamp of user\'s last activity recorded',
        example: Date.now()
    })
    lastOnline!: number;

    @ApiProperty({
        type: Boolean,
        description: 'Is a user currently online',
        example: false
    })
    now!: boolean;

}