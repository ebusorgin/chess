import { INestApplication } from "@nestjs/common";

export abstract class AppRuntimeContextUser {

    private static _app: INestApplication

    public static register(app: INestApplication) { AppRuntimeContextUser._app = app }

    public getRuntimeAppInstance() {
        return AppRuntimeContextUser._app
    }

}