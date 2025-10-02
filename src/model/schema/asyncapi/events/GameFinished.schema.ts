import { ApiProperty } from "@nestjs/swagger";
import { ChessGameFinishReason, ChessGameFinishResult, GameFinishedEvent, SupportedChessGameFinishReasons, SupportedChessGameFinishResults } from "../../../../types/events/event_types/GameFinished.event";
import { WsServerEvent, WsServerEventMessage } from "./Common.schema";
import { AsyncApiSpecificOperationOptions } from "nestjs-asyncapi";


class GameFinishedEventBodySchema
implements GameFinishedEvent {

    @ApiProperty({
        type: Number,
        description: 'ID of a finished game',
        example: 42
    })
    gameId!: number;

    @ApiProperty({
        type: String,
        description: `Game result: one of ${SupportedChessGameFinishResults.map(r => '`' + r + '`').join(', ')}`,
        example: 'win'
    })
    result!: ChessGameFinishResult;

    @ApiProperty({
        type: String,
        description: `Game finish reason:\n\n` +
            `Possible values:\n` +
            `- \`resigned\` – A player resigned from the game\n` +
            `- \`clock_expiry\` – A player’s move clock expired\n` +
            `- \`disconnect_timeout\` – A player disconnected from the game and did not reconnect in time\n` +
            `- \`checkmate\` – Game ended by checkmate\n` +
            `- \`approved_draw\` – Players agreed to a draw\n` +
            `- \`auto_draw_repetition\` – Draw by threefold repetition of position\n` +
            `- \`auto_draw_50moves\` – Draw by 50-move rule (no captures or pawn moves for 50 moves)\n` +
            `- \`stalemate\` – Draw by stalemate (no legal moves, not in check)\n` +
            `- \`auto_draw_insufficient_material\` – Draw due to insufficient mating material\n`,
        enum: SupportedChessGameFinishReasons,
        example: 'stalemate'
    })
    reason!: ChessGameFinishReason;

}

class GameFinishedEventSchema
extends WsServerEvent<'game_finished', GameFinishedEvent> {

    @ApiProperty({
        type: String,
        description: 'Event type: `game_finished`',
        example: 'game_finished'
    })
    declare type: 'game_finished'

    @ApiProperty({
        type: GameFinishedEventBodySchema,
        description: 'Game finished event body',
    })
    declare data: GameFinishedEventBodySchema

}

export class WsGameFinishedEvent
extends WsServerEventMessage {

    @ApiProperty({
        type: GameFinishedEventSchema,
        description: 'Game finished event'
    })
    declare body: GameFinishedEventSchema;

}

export const WsGameFinishedOperation : AsyncApiSpecificOperationOptions = {
    channel: 'events/game_finished',
    description: 'Event `game_finished`\n\n'+
    'Received from server when a game in which subscriber was participating has been finished',
    tags: [{ name: 'Server Events' }, { name: 'Gameplay' }],
    message: {
        name: 'ServerGameFinishedEvent',
        payload: WsGameFinishedEvent
    }
}