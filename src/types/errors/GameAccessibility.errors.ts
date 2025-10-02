

export class NotGameParticipantError extends Error {}

export class GameNotFoundError extends Error {}

export class GameFinishedError extends Error {}

export class GameModeConditionError extends Error {}

interface PlayingOtherGameErrorOptions extends ErrorOptions {

    self: boolean

}

export class PlayingOtherGameError extends Error {

    public self: boolean

    constructor(message: string, options: PlayingOtherGameErrorOptions){
        super(message, options)
        this.self = options.self
    }

}