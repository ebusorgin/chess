

export class InvalidContentProvidedError extends Error {

    public tags: string[]
    constructor(message: string, tags: string[]){
        super(message)
        this.tags = tags
    }

}