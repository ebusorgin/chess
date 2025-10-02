import { Duplex, Readable } from "node:stream";
import sharp from 'sharp'

interface FormattingOptions {

    outType: 'jpeg' | 'png'
    quality?: number

}

const DEFAULT_FORMATTING_OPTIONS : FormattingOptions = {
    outType: 'jpeg',
    quality: 100
}

export class ImageFormattingFactory {

    formatImage(
        content: Readable,
        options?: Partial<FormattingOptions>
    ): Duplex {

        if(!options) options = DEFAULT_FORMATTING_OPTIONS
        else options = {...DEFAULT_FORMATTING_OPTIONS, ...options}

        return content.pipe(
            sharp()[options.outType || 'jpeg']({ quality: options.quality })
        )

    }

}