import { Injectable } from "@nestjs/common";
import { S3 } from 'aws-sdk'
import { Readable } from "stream";

const endpoint = process.env.ASSET_STORAGE_PUBLIC_ENDPOINT,
    upload_url = process.env.ASSET_STORAGE_UPLOAD_URL || endpoint,
    region = process.env.ASSET_STORAGE_REGION,
    accessKeyId = process.env.ASSET_STORAGE_KEY_ID,
    secretAccessKey = process.env.ASSET_STORAGE_ACCESS_KEY

@Injectable()
export class AWSS3BucketAccessProvider {

    private source: S3

    constructor(){
        this.source = new S3({
            endpoint: upload_url,
            region,
            accessKeyId,
            secretAccessKey,
            s3ForcePathStyle: true, // Required for MinIO
            signatureVersion: 'v4' // Required for MinIO
        });
    }

    async createBucket(bucket: string) {

        return await new Promise((resolve, reject) => {

            this.source.createBucket({
                Bucket: bucket,
                CreateBucketConfiguration: {
                    LocationConstraint: region
                }
            }, (err, data) => {
                if(err && !err.message.match(/succeeded|Please select a different name/)) {
                    return reject(new Error('Bucket creation error: '+err.message, { cause: err }))
                }
                resolve(data)

            })

        })

    }

    async setBucketReadonly(bucket: string) {

        const bucketPolicy = {
            Version: '2012-10-17',
            Statement: [
                {
                    Sid: 'PublicReadGetObject',
                    Effect: 'Allow',
                    Principal: '*',
                    Action: 's3:GetObject',
                    Resource: `arn:aws:s3:::${bucket}/*`
                }
            ]
        };
          
        await new Promise((resolve, reject) => {

            this.source.putBucketPolicy({
                Bucket: bucket,
                Policy: JSON.stringify(bucketPolicy)
            }, (err, data) => {

                if(err) return reject(err)
                resolve(data)

            })

        })

    }

    async upload(bucket: string, filename: string, mime: string, body: Readable | Buffer){

        return await new Promise<string>((resolve, reject) => {

            this.source.upload({
                Bucket: bucket,
                Key: filename,
                Body: body,
                ContentType: mime,
            }, (err, data) => {
    
                if(err) return reject(err)
                resolve(this.getAssetURL(bucket, filename))
    
            })

        })

    }

    public getAssetURL(bucket: string, filename: string){

        const uploadUrl = new URL(upload_url!),
            exposeUrl = new URL(endpoint!)

        // if upload url matches download url, produce url with bucket name path
        if(uploadUrl.hostname == exposeUrl.hostname)
            return `${endpoint}/${bucket}/${filename}`
        // otherwise produce url without it (e.g. for Cloudfront or custom request proxying)
            return `${endpoint}/${filename}`


    }

}