import 'mocha'
import { expect } from 'chai'
import { AWSS3BucketAccessProvider } from '../../../src/providers/vendor/AWS.S3Bucket.provider'
import { createReadStream, readFileSync } from 'fs'
import axios from 'axios'

describe('S3BucketProvider integration tests', () => {

    const provider = new AWSS3BucketAccessProvider()

    it('Create bucket: should succeed; Should not overwrite already existing bucket', async function(){

        await provider.createBucket('avatars')

    })

    it('Set bucket access to public readonly: should exist', async function(){

        await provider.setBucketReadonly('avatars')

    })

    it('Upload dummy avatar to bucket: should succeed & overwrite existing fiile', async function(){

        const location = await provider.upload('avatars', 'dummy.png', 'image/png', createReadStream('./artifacts/dummyavatar.png'))
        expect(location).eq(provider.getAssetURL('avatars', 'dummy.png'))

    })

    it('Download file from bucket: should exist & match uploaded', async function(){

        const asset = await axios.get(provider.getAssetURL('avatars', 'dummy.png'))

        expect(asset.data).not.undefined

        expect(asset.data.toString()).eq(readFileSync('./artifacts/dummyavatar.png').toString())

    })

})