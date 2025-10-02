import { Controller, HttpStatus, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Request, Response } from "express";
import { AuthRouteParams } from "../../types/auth/JWTAuth.types";
import { APISendUserReportRequest, APISendUserReportResponse } from "../../model/schema/rest/UserReports.schema";
import { GenericAPIError, GenericBadRequestResponse, ServerErrorResponse } from "../../model/schema/rest/Generic.schema";
import { UserReportsProvider } from "../../providers/UserReports.provider";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { UseJWT } from "../../providers/guards/JWTAuth.provider";
import { RateLimit } from "../../providers/interceptors/RateLimiting.interceptor";

@Controller('feedback')
@ApiTags('User feedback')
export class UserReportsController {

    constructor(
        private reports: UserReportsProvider
    ){}

    @Post('send_report')
    @ApiOperation({ summary: 'Send feedback to server from user input or application runtime for manual review' })
    @RateLimit(10)
    @UseJWT(false)
    @ApiBody({
        type: () => APISendUserReportRequest,
        description: 'Send feedback to server from user input or application runtime'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        type: () => APISendUserReportResponse,
        description: 'Successfully sent feedback to server for review'
    })
    @GenericBadRequestResponse()
    @ServerErrorResponse()
    async sendReport(
        @Req() request: Request<AuthRouteParams, unknown, APISendUserReportRequest, unknown>,
        @Res() response: Response<APISendUserReportResponse | GenericAPIError>
    ){

        try {

            const { userId } = request.params.authData || { userId: '0' }

            const { subject, subject_id, subjectId /*fallback for non-compliant clients*/, type, message, meta } = request.body

            if(!+subjectId! && !+subject_id) throw new InvalidParameterError('Subject ID must be a valid number')

            await this.reports.createReport(+userId, subject, (+subject_id || +subjectId!), type, message || '', meta || '')

            return response.status(HttpStatus.OK)
                .json({ success: true })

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