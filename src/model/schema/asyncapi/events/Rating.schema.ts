import { ApiProperty } from "@nestjs/swagger";
import { RatingShiftEvent } from "../../../../types/events/event_types/Rating.event";
import { ChessGameMode } from "../../../../types/model/ChessGame.model";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";


class RatingShiftEventBody implements RatingShiftEvent {

    @ApiProperty({
        type: Number,
        description: 'User ID for which rating value has changed',
        example: 2
    })
    userId!: number;

    @ApiProperty({
        type: Number,
        description: 'Game ID that have been won (or drawn?) so that rating shift happened',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: String,
        description: 'Game mode',
        example: 'online'
    })
    mode!: ChessGameMode;

    @ApiProperty({
        type: Number,
        description: 'Initial rating value before change',
        example: 1000
    })
    from!: number;

    @ApiProperty({
        type: Number,
        description: 'Resulting rating value after change',
        example: 1002
    })
    to!: number;

    @ApiProperty({
        type: Number,
        description: 'Scenario games only: total "stars" count for a current best progress'
    })
    stars!: number;

}

class RatingShiftEventSchema extends WsServerEvent<'rating_shift', RatingShiftEventBody> {

    @ApiProperty({
        type: String,
        description: 'Event type: `rating_shift`',
        example: 'rating_shift'
    })
    declare type: 'rating_shift'

    @ApiProperty({
        type: RatingShiftEventBody,
        description: 'Rating shift event body',
    })
    declare data: RatingShiftEventBody

}

export class WsRatingShiftEvent extends WsServerEventMessage {

    @ApiProperty({
        type: RatingShiftEventSchema,
        description: 'Rating shift event'
    })
    declare body: RatingShiftEventSchema;

}

class OpponentRatingShiftEventSchema extends WsServerEvent<'opponent_rating_shift', RatingShiftEventBody> {

    @ApiProperty({
        type: String,
        description: 'Event type: `opponent_rating_shift`',
        example: 'opponent_rating_shift'
    })
    declare type: 'opponent_rating_shift'

    @ApiProperty({
        type: RatingShiftEventBody,
        description: 'Rating shift event body',
    })
    declare data: RatingShiftEventBody

}

export class WsOpponentRatingShiftEvent extends WsServerEventMessage {

    @ApiProperty({
        type: OpponentRatingShiftEventSchema,
        description: 'Opponent rating shift event'
    })
    declare body: OpponentRatingShiftEventSchema;

}

export const WsRatingShiftOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/rating_shift',
    description: 'Event `rating_shift`\n\n'+
    'Received from server when there is a rating change happened after finishing a game that subscriber user participated in. '+
    'Includes only player\'s own rating shifts for now.',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerRatingShiftEvent',
        payload: WsRatingShiftEvent
    }
}

export const WsOpponentRatingShiftOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/opponent_rating_shift',
    description: 'Event `opponent_rating_shift`\n\n'+
    'Received from server when there is a change happened in opponent\'s rating after finishing a game that subscriber user participated in.',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerOpponentRatingShiftEvent',
        payload: WsOpponentRatingShiftEvent
    }
}