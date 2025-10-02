import { ApiProperty } from "@nestjs/swagger";
import { GenericAPISuccessResponse } from "./Generic.schema";
import { IDesk } from "../../../types/model/Desk.model";
import { DEFAULT_DESK_IDENTIFIER } from "../../../constants/Desk.constants";


export class APIGetActiveDeskRequest {

    @ApiProperty({
        type: String,
        description: 'User ID from which to obtain current active desk & its stats from. '+
        'Defaults to authenticated user ID if not explicitly provided',
        required: false,
        example: '1337'
    })
    userId!: string    

}

export class APIDeskEntitySchema implements Omit<IDesk, 'userId' | 'active'> {

    @ApiProperty({
        type: String,
        description: 'Desk ID. Identifiers for desks are determined by application client, '+
        'but if no desk was explicitly set as active previously, '+
        'a desk with ID `'+DEFAULT_DESK_IDENTIFIER+'` will be always used as currently active',
        example: 'default'
    })
    desk_id!: string;

    @ApiProperty({
        type: Number,
        description: 'Total wins amount recorded while a current desk was active',
        example: 12
    })
    wins!: number;

}

export class APIGetActiveDeskResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: APIDeskEntitySchema,
        description: 'Active desk information'
    })
    desk!: APIDeskEntitySchema

}

export class APISetActiveDeskRequest {

    @ApiProperty({
        type: String,
        description: 'Desk ID. Identifiers for desks are determined by application client, '+
        'but if no desk was explicitly set as active previously, '+
        'a desk with ID `'+DEFAULT_DESK_IDENTIFIER+'` will be always used as currently active',
        example: 'default'
    })
    desk_id!: string
    
}

export class APISetActiveDeskResponse extends GenericAPISuccessResponse {

    @ApiProperty({
        type: APIDeskEntitySchema,
        description: 'Active desk information'
    })
    desk!: APIDeskEntitySchema

}