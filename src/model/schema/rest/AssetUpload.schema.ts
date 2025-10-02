import { ApiProperty } from "@nestjs/swagger";
import { GenericAPIError, GenericAPISuccessResponse } from "./Generic.schema";


export class APIAssetUploadResponseBody
extends GenericAPISuccessResponse {

    @ApiProperty({
        type: String,
        description: 'URL for download',
        example: 'https://s3.eu-central-1.amazonaws.com/bucket/asset.jpg'
    })
    url!: string
    
}

export class APIAssetUploadContentFilterError extends GenericAPIError {

    @ApiProperty({
        type: [String],
        description: 'Additional tags related to content filter rejection reason',
        example: ['nudity']
    })
    tags!: string[]

}