

export class RequestLimitError extends Error {
    public retryIn: number
    constructor(message: string, retryIn: number){
        super(message)
        this.retryIn = retryIn
    }
}