import { ApiProperty } from "@nestjs/swagger";
import { GenericAPISuccessResponse } from "./Generic.schema";


export class APIPurchaseTransferExecRequest {

    @ApiProperty({
        type: [String],
        description: 'External purchase coordinator user IDs list to associate with a current user',
        example: ['$AnonymousId:327519032', '$AnonymousId:981561324']
    })
    uids!: string[]

}

export class APIPurchaseTransferExecResponse extends GenericAPISuccessResponse {}