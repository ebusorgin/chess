

export class ExternalNotificationTokenValidationError extends Error {

    tokens: string[];

    constructor(message: string, tokens: string[]) {
        super(message)
        this.tokens = tokens
    }

}