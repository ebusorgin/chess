import { Controller, Get, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { APIGetActiveDeskRequest, APIGetActiveDeskResponse, APISetActiveDeskRequest, APISetActiveDeskResponse } from "../../model/schema/rest/Desks.schema";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { DesksProvider } from "../../providers/Desks.provider";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { DEFAULT_DESK_IDENTIFIER } from "../../constants/Desk.constants";


@Controller('desks')
@ApiTags('Desks')
export class DesksController {

    constructor(
        private desks: DesksProvider
    ){}

    @Get('current')
    @ApiOperation({ summary: 'Get currently active desk style selected by a user' })
    @UseJWT()
    @ApiQuery({
        type: () => APIGetActiveDeskRequest,
        description: 'Get user\'s current active desk style and other counters e.g. wins. '+
        'Identifiers for desks are determined by application client, '+
        'but if no desk was explicitly set as active previously, '+
        'a desk with ID `'+DEFAULT_DESK_IDENTIFIER+'` will be always used as currently active'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APIGetActiveDeskResponse,
        description: 'Successfully obtained currently selected desk information'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async getActiveDesk(
        @Req() request: Request<AuthRouteParams, unknown, unknown, APIGetActiveDeskRequest>,
        @Res() response: Response<APIGetActiveDeskResponse | GenericAPIError>
    ){

        try {

            let { userId } = request.query

            if(!userId) userId = request.params.authData.userId

            const desk = await this.desks.getActiveDesk(+userId)

            return response.status(HttpStatus.OK).json({ success: true, desk })

        } catch(ex) {

            const { message, stack } = ex as Error

            //...

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })
            
        }

    }

    @Post('set_active')
    @ApiOperation({ summary: 'Set currently active desk' })
    @UseJWT()
    @ApiBody({
        type: () => APISetActiveDeskRequest,
        description: 'Set current active desk style by desk_id. '+
        'Identifiers for desks are determined by application client, '+
        'but if no desk was explicitly set as active previously, '+
        'a desk with ID `'+DEFAULT_DESK_IDENTIFIER+'` will be always used as currently active'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APISetActiveDeskResponse,
        description: 'Successfully changed current desk style'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async setActiveDesk(
        @Req() request: Request<AuthRouteParams, unknown, APISetActiveDeskRequest, unknown>,
        @Res() response: Response<APISetActiveDeskResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData,
                { desk_id } = request.body
                
            if(typeof(desk_id) !== 'string' || desk_id == '')
                return response.status(HttpStatus.BAD_REQUEST)
                    .json({ success: false, error: 'Invalid desk_id: '+desk_id})

            const desk = await this.desks.setActiveDesk(+userId, desk_id)

            return response.status(HttpStatus.OK)
                .json({ success: true, desk })

        } catch(ex) {

            const { message, stack } = ex as Error

            switch(true) {

                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST)
                        .json({ success: false, error: message })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: message, stack })

        }

    }

}