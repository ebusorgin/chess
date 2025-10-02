import { expect } from 'chai'
import 'mocha'
import { ImageFormattingFactory } from '../../../src/providers/factory/ImageFormatting.factory'
import { createReadStream, createWriteStream, readFileSync, writeFileSync } from 'fs'

describe('ImageFormattingFactory unit tests', () => {

    const factory = new ImageFormattingFactory()

    it('Format dummy avatar as JPG: should succeed', async function(){

        await new Promise<void>((resolve, reject) => {

            factory.formatImage(createReadStream('./artifacts/dummyavatar.png'), { outType: 'jpeg' })
            .pipe(createWriteStream('./artifacts/dummyavatar.jpg'))
            .on('error', reject)
            .on('finish', resolve)

        })

        const output = readFileSync('./artifacts/dummyavatar.jpg')
        expect(output.length)

    })
    
})