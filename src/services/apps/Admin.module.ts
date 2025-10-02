import {MiddlewareConsumer, Module, NestModule} from "@nestjs/common";
import {StaticFileController} from "../../controllers/admin/static.controller";
import {ProfileDataProvider} from "../../providers/ProfileData.provider";
import {UserReportsProvider} from "../../providers/UserReports.provider";
import {AdministrativeProvider} from "../../providers/AdministrativeProvider";
import {UserRestrictionsProvider} from "../../providers/UserRestrictions.provider";




@Module({
    imports: [],
    providers: [UserRestrictionsProvider,ProfileDataProvider,UserReportsProvider,AdministrativeProvider,UserReportsProvider,UserRestrictionsProvider],
    controllers:[StaticFileController]
})
export class AdminModule {}
