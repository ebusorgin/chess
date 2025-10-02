import { Controller, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { PaywallProvider } from "../../providers/Paywall.provider";
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { APIPurchaseTransferExecRequest, APIPurchaseTransferExecResponse } from "../../model/schema/rest/IAP.schema";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";

@Controller('iap')
@ApiTags('In-App Purchases flow')
export class IAPController {

    constructor(
        private paywall: PaywallProvider
    ){}

    @Post('sync')
    @ApiOperation({ summary: 'Execute pending in-app purchases transfers' })
    @UseJWT()
    @ApiBody({
        type: () => APIPurchaseTransferExecRequest,
        description: 'Execute pending in-app purchases transfers'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: APIPurchaseTransferExecResponse,
        description: 'Successfully scheduled pending in-app purchase transfers for execution'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async transferSubscriptions(
        @Req() request: Request<AuthRouteParams, unknown, APIPurchaseTransferExecRequest>,
        @Res() response: Response<APIPurchaseTransferExecResponse | GenericAPIError>
    ){

        try {

            const { uids } = request.body

            if(!Array.isArray(uids))
                throw new InvalidParameterError('Invalid uids array')


            uids.map(uid => {
                if(typeof uid !== 'string')
                    throw new InvalidParameterError('Invalid uid in array: '+uid)
            })

            await this.paywall.executeAllPendingTransfers(uids)

            return response.status(HttpStatus.OK)
                .json({ success: true })

        } catch(ex) {

            const error = (ex as Error).message, stack = (ex as Error).stack

            switch(true) {

                case ex instanceof InvalidParameterError:
                    return response.status(HttpStatus.BAD_REQUEST)
                        .json({ success: false, error })

            }

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error, stack })

        }

    }

}