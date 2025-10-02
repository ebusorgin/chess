import { NestFactory } from "@nestjs/core"
import {AdminModule} from "../apps/Admin.module";
import cookieParser from 'cookie-parser';

export const startAdminServer = async() => {

    const app = await NestFactory.create(AdminModule)
    app.use(cookieParser());
    await app.init()



    const admin_port = process.env.ADMIN_SERVER_PORT || 4095
    await app.listen(admin_port)

}