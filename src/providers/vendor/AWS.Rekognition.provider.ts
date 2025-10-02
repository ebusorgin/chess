import { Injectable } from "@nestjs/common";
import { UploadFilterProvider } from "./abstract/UploadFilter.provider";
import { Rekognition } from 'aws-sdk'

const region = process.env.ASSET_STORAGE_REGION,
    accessKeyId = process.env.ASSET_STORAGE_KEY_ID,
    secretAccessKey = process.env.ASSET_STORAGE_ACCESS_KEY

@Injectable()
export class AWSRekognitionProvider 
extends UploadFilterProvider {

    private filter: Rekognition

    constructor(){
        super()
        this.filter = new Rekognition({
            region,
            accessKeyId,
            secretAccessKey
        })
    }

    async getFilterResult(
        buf: Buffer,
        exclude: string[] = []
    ): Promise<string[]> {

        const params: Rekognition.Types.DetectModerationLabelsRequest = {
            Image: {
                Bytes: buf
            },
            MinConfidence: 75
        }
        
        const data = await this.filter.detectModerationLabels(params).promise()

        return !data.ModerationLabels ? [] :
            data.ModerationLabels
                .filter(l => !!l.Name && exclude.indexOf(l.Name) == -1)
                .map(l => l.Name!)

    }

}