import { ApiProperty } from "@nestjs/swagger";
import { IUserReport } from "../../../types/model/UserReports.model";
import { USER_REPORT_MAX_MESSAGE_LEN, USER_REPORT_MAX_METADATA_LEN, USER_REPORT_MAX_SUBJECT_LEN, USER_REPORT_MAX_TYPE_LEN } from "../../../constants/UserReports.constants";
import { GenericAPISuccessResponse } from "./Generic.schema";

export class APISendUserReportRequest implements Omit<IUserReport, 'from' | 'iat' | 'tags'> {

    @ApiProperty({
        type: String,
        description: 'Report type; Can be arbitrary string of maximum '+USER_REPORT_MAX_TYPE_LEN+' characters. '+
        'Recommended use is to provide a report type accordng to intended report processing case, '+
        'like `complaint`, `suggestion` or `client_error`',
        required: true
    })
    type!: string;

    @ApiProperty({
        type: String,
        description: 'Report or complaint subject. Can be and arbitrary string of maximum '+USER_REPORT_MAX_SUBJECT_LEN+' characters. '+
        'Recommended use is to provide a subject type like `avatar`, `user` or `game` according to actual subject being reported`',
        example: 'avatar',
        required: true
    })
    subject!: string;

    @ApiProperty({
        type: Number,
        description: 'Report or complaint subject identifier. Can be a user ID, game ID or any other numeric identifier related to a subject. '+
        'Defaults to zero if not specified',
        example: 1337,
        required: false
    })
    subject_id!: number;

    subjectId?: number; // fallback for non-compliant clients

    @ApiProperty({
        type: String,
        description: 'Report message. Can be arbitrary string of maximum '+USER_REPORT_MAX_MESSAGE_LEN+' characters. '+
        'Can be user input message or code-generated one in case of automated error reporting. '+
        'Defaults to empty string if not specified',
        required: false,
        default: ''
    })
    message!: string;

    @ApiProperty({
        type: String,
        description: 'Report metadata. Can be arbitrary string of maximum '+USER_REPORT_MAX_METADATA_LEN+' characters. '+
        'Can be used to store any device or application build related data, if relevant. '+
        'Defaults to empty string if not specified',
        required: false,
        default: ''
    })
    meta!: string;

}

export class APISendUserReportResponse extends GenericAPISuccessResponse {}