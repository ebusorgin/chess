import { forwardRef, Inject, Injectable } from "@nestjs/common";
import { AWSS3BucketAccessProvider } from "./vendor/AWS.S3Bucket.provider";
import { ImageFormattingFactory } from "./factory/ImageFormatting.factory";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import { UploadFilterProvider } from "./vendor/abstract/UploadFilter.provider";
import { InvalidContentProvidedError } from "../types/errors/ContentFiltering.errors";

const BUCKET_NAME = process.env.AVATAR_UPLOAD_BUCKET_NAME || 'xchess-avatars'

@Injectable()
export class AvatarUploadsProvider {

    private formatting : ImageFormattingFactory

    constructor(
        private filter: UploadFilterProvider,
        @Inject(forwardRef(() => AWSS3BucketAccessProvider))
        private s3: AWSS3BucketAccessProvider
    ){
        this.formatting = new ImageFormattingFactory()
    }

    async uploadAvatar(userId: number, file: Express.Multer.File) {

        const labels = await this.filter.getFilterResult(file.buffer)
        if(labels.length)
            throw new InvalidContentProvidedError('Inappropriate content detected in uploaded avatar', labels)

        return new Promise<string>((resolve, reject) => {

            const stream = new Readable()

            const filename = randomUUID()+'.jpg'

            this.s3.upload(
                BUCKET_NAME, filename, 'image/jpeg',
                this.formatting.formatImage(stream, { outType: 'jpeg' })
            )
            .then(resolve)
            .catch(reject)

            stream.push(file.buffer)
            stream.push(null)

        })

    }

}