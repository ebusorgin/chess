import { ApiProperty } from "@nestjs/swagger";
import { GenericAPISuccessResponse } from "./Generic.schema";
import { IProfileSetting } from "../../../types/model/Profile.model";
import { PROFILE_SETTING_NAME_LIMIT, PROFILE_SETTING_VALUE_LIMIT, PROFILE_SETTINGS_PER_BULK_UPDATE_LIMIT } from "../../../constants/ProfileSettiings.constants";

export class APIProfileSettingSchema implements Omit<IProfileSetting, 'userId'> {

    @ApiProperty({
        type: String,
        description: `Profile setting field name. Limited to ${PROFILE_SETTING_NAME_LIMIT} characters`,
        example: 'allowSound'
    })
    name!: string;

    @ApiProperty({
        type: String,
        description: `Profile setting field value. Always a string, limited to ${PROFILE_SETTING_VALUE_LIMIT} characters`,
        example: 'never'
    })
    value!: string;

}

export class APIGetProfileSettingsRequest {}

export class APIGetProfileSettingsResponse 
extends GenericAPISuccessResponse {

    @ApiProperty({
        type: [APIProfileSettingSchema],
        description: 'List of all profiile settings that exist in a profile'
    })
    settings!: Omit<IProfileSetting, 'userId'>[]

}

export class APIUpsertProfileSettingsRequest {

    @ApiProperty({
        type: [APIProfileSettingSchema],
        description: `Partial list of updated profile settings (upsert). Currently accepts up to ${
            PROFILE_SETTINGS_PER_BULK_UPDATE_LIMIT
        } entries per request`,
        example: [
            { name: 'allowSound', value: 'never' },
            { name: 'timezone', value: '-60' }
        ]
    })
    settings!: Omit<IProfileSetting, 'userId'>[]

}

export class APIUpsertProfileSettingsResponse {

    @ApiProperty({
        type: [APIProfileSettingSchema],
        deprecated: true,
        description: 'List of settings that have been added or modified',
    })
    settings!: IProfileSetting[]

}