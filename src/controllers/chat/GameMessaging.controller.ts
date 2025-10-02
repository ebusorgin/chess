import { Controller, Get, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { GameMessagingProvider } from "../../providers/GameMessaging.provider";
import { APICreateChatRequest, APIChatRoomInfoResponse, APIGetChatHistoryRequest, APIGetChatHistoryResponse, APIListChatRoomsRequest, APIListChatRoomsResponse, APISendChatMessageRequest, APISendChatMessageResponse, APISendGameEmoteRequest, APISendGameEmoteResponse, APISetChatBlockRequest, APISetChatBlockResponse, APIGetChatRoomRequest, APIClearChatHistoryRequest, APIClearChatHistoryResponse, APICountTotalUnseenRequest, APICountTotalUnseenResponse } from "../../model/schema/rest/GameMessaing.schema";
import { GenericAPIError, GenericBadRequestResponse, GenericRateLimitedResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { AccessDeniedError, AccessSettingsViolationError } from "../../types/errors/Access.errors";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { PaywallPermissionError } from "../../types/model/Paywall.model";
import { RecordNotFoundError } from "../../types/errors/Idempotence.errors";
import { CHAT_INSTANCES_PER_PAGE_REQUEST, CHAT_MESSAGES_PER_PAGE_REQUEST } from "../../constants/Chat.constants";
import { RequestLimitError } from "../../types/errors/RequestLimit.errors";


@Controller('chat')
@ApiTags('Chat & in-game messaging')
export class GameMessagingController {

    constructor(
        private messaging: GameMessagingProvider
    ){}

    @Post('game/emote')
    @ApiOperation({ summary: 'Send emote message in a game'})
    @RateLimit(2, 1_000)
    @UseJWT()
    @ApiBody({
        type: () => APISendGameEmoteRequest,
        description: 'Send emote message in game'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APISendGameEmoteResponse,
        description: 'Successfully sent emote message'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'Sender player is not a participant of game'
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        type: () => GenericAPIError,
        description: 'Invalid message content provided'
    })
    @ServerErrorResponse()
    async sendGameMessage(
        @Req() request: Request<AuthRouteParams, unknown, APISendGameEmoteRequest>,
        @Res() response: Response<APISendGameEmoteResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { gameId, type } = request.body

            if(typeof(type) != 'string' || !type)
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid "type" property value provided: '+type })

            await this.messaging.sendEmoji(gameId, +userId, type)

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.FORBIDDEN).json({ success: false, error: message })
                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST).json({ success: false, error: message }) 

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
                success: false, error: message, stack
            })

        }

    }

    @Post('create')
    @ApiOperation({ summary: 'Create chat conversation with another player' })
    @RateLimit(2, 1_000)
    @UseJWT()
    @ApiBody({
        type: () => APICreateChatRequest,
        description: 'Create chat conversation with another player'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Successfully created chat conversation with another player',
        type: () => APIChatRoomInfoResponse
    })
    @ApiResponse({
        status: HttpStatus.PAYMENT_REQUIRED,
        type: () => GenericAPIError,
        description: 'User is not allowed to create chat rooms due to lack of paid content subscription'
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        type: () => GenericAPIError,
        description: 'Target user does not exist'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'Recipients do not allow creating chat conversations with them according to their privacy settings.'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async createChat(
        @Req() request: Request<AuthRouteParams, unknown, APICreateChatRequest>,
        @Res() response: Response<APIChatRoomInfoResponse | GenericAPIError | GenericRateLimitedResponse>
    ){

        try {

            const { userId } = request.params.authData,
                { withUserId } = request.body

            if(typeof(withUserId) != 'number') return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: 'Invalid "withUserId" parameter: '+withUserId })

            const { room, members } = await this.messaging.createChat(+userId, withUserId),
                blocked = !!members.find(m => m.blocked)

            return response.status(HttpStatus.OK)
                .json({ success: true, room: {...room, members, blocked } })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof PaywallPermissionError:
                    return response.status(HttpStatus.PAYMENT_REQUIRED).json({ success: false, error: message })
                case ex instanceof RecordNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND).json({
                        success: false, error: 'This player has been removed'
                    })
                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST).json({ success: false, error: message })
                case ex instanceof AccessSettingsViolationError:
                    return response.status(HttpStatus.FORBIDDEN).json({
                        success: false, error: 'This player is not receiving messages'
                    })
                case ex instanceof RequestLimitError:
                    return response.status(HttpStatus.TOO_MANY_REQUESTS).json({
                        success: false, error: 'You have reached your daily chat limit',
                        retryIn: ex.retryIn
                    })
                // case ratelimited: 429 with retryIn

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
                success: false, error: message, stack
            })

        }

    }

    @Get('room')
    @ApiOperation({ summary: 'Get chat conversation details by its ID' })
    @RateLimit(2, 1_000)
    @UseJWT()
    @ApiQuery({
        type: () => APIGetChatRoomRequest,
        description: 'Get chat conversation details by its ID'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIChatRoomInfoResponse,
        description: 'Successfully obtained chat conversation details'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'User is not a member of specified chat conversation'
    })
    async getChatRoom(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetChatRoomRequest>,
        @Res() response: Response<APIChatRoomInfoResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { chatId } = request.query

            if(!+chatId) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: 'Invalid "chatId" parameter: '+chatId })

            const { room, members } = await this.messaging.getChatRoom(+userId, +chatId),
                blocked = !!members.find(m => m.blocked)

            return response.status(HttpStatus.OK)
                .json({ success: true, room: {...room, members, blocked} })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof RecordNotFoundError:
                    return response.status(HttpStatus.NOT_FOUND).json({ success: false, error: message })
                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST).json({ success: false, error: message })
                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.FORBIDDEN).json({ success: false, error: message })
                // case access denied (not a member of room)

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
                success: false, error: message, stack
            })

        }

    }

    @Get('list_rooms')
    @ApiOperation({ summary: 'List currently open chat conversations with other players' })
    @RateLimit(2, 1_000)
    @UseJWT()
    @ApiQuery({
        type: () => APIListChatRoomsRequest,
        description: 'List currently open chat conversations with other players'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIListChatRoomsResponse,
        description: 'Successfully obtained list of open chatrooms'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async listRooms(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIListChatRoomsRequest>,
        @Res() response: Response<APIListChatRoomsResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                query = request.query

            if(+query.limit! && +query.limit! > CHAT_INSTANCES_PER_PAGE_REQUEST)
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Exceeded maximum "limit" parameter value: '+CHAT_INSTANCES_PER_PAGE_REQUEST })


            const result = await this.messaging.listChatRooms(
                +userId,
                !!(+query.withEmpty! || 0),
                +query.limit! || CHAT_INSTANCES_PER_PAGE_REQUEST,
                +query.page! || 0
            )

            return response.status(HttpStatus.OK)
                .json({ success: true, ...result })

        } catch(ex) {

            const { message, stack } = ex as Error
            
            //...

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, error: message, stack })

        }

    }

    @Post('send')
    @ApiOperation({ summary: 'Send chat message to an existing chat conversation with other player' })
    @RateLimit(3, 1_000)
    @UseJWT()
    @ApiBody({
        type: () => APISendChatMessageRequest,
        description: 'Send chat message to an existing chat conversation with other player'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APISendChatMessageResponse,
        description: 'Successfully sent chat message'
    })
    @ApiResponse({
        status: HttpStatus.NOT_ACCEPTABLE,
        type: () => GenericAPIError,
        description: 'User has no access to a chat room, or has been blocked by other conversation member(s)'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'Message recipients do not allow sending them chat messages according to their privacy settings'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async sendChatMessage(
        @Req() request: Request<AuthRouteParams, unknown, APISendChatMessageRequest>,
        @Res() response: Response<APISendChatMessageResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { content, chatId } = request.body

            await this.messaging.sendMessage(+userId, chatId, content)

            return response.status(HttpStatus.OK)
                .json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error
            
            switch(true) {

                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST).json({ success: false, error: message }) 
                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.NOT_ACCEPTABLE).json({
                        success: false, error: 'This player has blocked you'
                    })
                case ex instanceof AccessSettingsViolationError:
                    return response.status(HttpStatus.FORBIDDEN).json({
                        success: false, error: 'This player is not receiving messages'
                    })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, error: message, stack })

        }

    }

    @Get('history')
    @ApiOperation({ summary: 'Get messages history of a chat room' })
    @RateLimit(3, 1_000)
    @UseJWT()
    @ApiQuery({
        type: () => APIGetChatHistoryRequest,
        description: 'Get messages history of a chat room'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIGetChatHistoryResponse,
        description: 'Successfully obtained chat messages history'
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        type: () => GenericAPIError,
        description: 'Chat room with specified ID has not been found or user has no access to it'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getMessageHistory(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetChatHistoryRequest>,
        @Res() response: Response<APIGetChatHistoryResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { chatId, page, limit, before, after } = request.query

            for(let param of ['limit', 'before', 'after'] as (keyof APIGetChatHistoryRequest)[]){
                if(typeof(request.query[param]) != 'undefined' && isNaN(+request.query[param]))
                    return response.status(HttpStatus.BAD_REQUEST)
                        .json({ success: false, error: `Invalid "${param}" parameter: ${request.query[param]}`})
            }

            if(!+chatId) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: `Invalid "chatId" parameter: ${chatId}`})

            const messages = await this.messaging.getChatHistory(+userId, +chatId, {
                limit: +(limit || '0') || CHAT_MESSAGES_PER_PAGE_REQUEST,
                page: +(page || '0'),
                before: before ? +before : undefined,
                after: after && +after != 0 ? +after : undefined
            })

            return response.status(HttpStatus.OK)
                .json({ success: true, messages })

        } catch(ex) {

            const { message, stack } = ex as Error
            
            switch(true) {

                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST).json({ success: false, error: message }) 
                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.NOT_FOUND).json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, error: message, stack })

        }

    }

    @Post('block')
    @ApiOperation({ summary: 'Set a block for incoming messages and listing in chatrooms for a specific chat conversation' })
    @RateLimit(2, 1_000)
    @UseJWT()
    @ApiBody({
        type: () => APISetChatBlockRequest,
        description: 'Set a block for incoming messages and listing in chatrooms for a specific chat conversation'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APISetChatBlockResponse,
        description: 'Successfully blocked a chatroom listing and incoming messages notifications'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'User is not a member a specified chat conversation'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async blockChat(
        @Req() request: Request<AuthRouteParams, unknown, APISetChatBlockRequest>,
        @Res() response: Response<APISetChatBlockResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { chatId } = request.body

            if(!+chatId) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: 'Invalid "chatId" parameter: '+chatId })

            await this.messaging.setChatBlock(+userId, +chatId)

            return response.status(HttpStatus.OK).json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error
            
            switch(true) {

                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST).json({ success: false, error: message }) 
                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.FORBIDDEN).json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, error: message, stack })

        }

    }

    @Post('clear_history')
    @ApiOperation({ summary: 'Clear chat messages history of a chat room' })
    @UseJWT()
    @RateLimit(2, 1_000)
    @ApiBody({
        type: () => APIClearChatHistoryRequest,
        description: 'Clear chat messages history of a chat room'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIClearChatHistoryResponse,
        description: 'Successfully cleared chat messages history'
    })
    @ApiResponse({
        status: HttpStatus.FORBIDDEN,
        type: () => GenericAPIError,
        description: 'User is not a member of specified chat conversation'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async clearHistory(
        @Req() request: Request<AuthRouteParams, unknown, APIClearChatHistoryRequest>,
        @Res() response: Response<APIClearChatHistoryResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { chatId } = request.body

            if(!+chatId) return response.status(HttpStatus.BAD_REQUEST)
                .json({ success: false, error: 'Invalid "chatId" parameter: '+chatId })

            await this.messaging.clearChatHistory(+userId, chatId)

            return response.status(HttpStatus.OK).json({ success: true })

        } catch(ex) {

            const { message, stack } = ex as Error
            
            switch(true) {

                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST).json({ success: false, error: message }) 
                case ex instanceof AccessDeniedError:
                    return response.status(HttpStatus.FORBIDDEN).json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, error: message, stack })

        }

    }

    @Get('unseen')
    @ApiOperation({ summary: 'Get number of unseen messages in all chatrooms' })
    @RateLimit(2, 1_000)
    @UseJWT()
    @ApiQuery({
        type: () => APICountTotalUnseenRequest,
        description: 'Get number of unseen messages in all chatrooms'
    })
    @ApiResponse({
        type: () => APICountTotalUnseenResponse,
        status: HttpStatus.OK,
        description: 'Successfully obtained number of unseen messages in all chatrooms'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async countTotalUnseen(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APICountTotalUnseenRequest>,
        @Res() response: Response<APICountTotalUnseenResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData

            const total = await this.messaging.countTotalUnseen(+userId)

            return response.status(HttpStatus.OK).json({ success: true, total })

        } catch(ex) {

            const { message, stack } = ex as Error
            
            switch(true) {

                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST).json({ success: false, error: message }) 

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, error: message, stack })

        }

    }

}