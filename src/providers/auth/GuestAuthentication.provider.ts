import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { UsersFactory } from "../factory/Users.factory";
import { createJWTAuthToken } from "../guards/JWTAuth.provider";
import { ProfilesFactory } from "../factory/Profiles.factory";
import { AccessDeniedError } from "../../types/errors/Access.errors";

@Injectable()
export class GuestAuthenticationProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private users: UsersFactory;
    private profiles: ProfilesFactory;

    constructor(){
        this.users = new UsersFactory()
        this.profiles = new ProfilesFactory()
    }

    async onApplicationBootstrap() {
        await this.users.init()
        await this.profiles.init()
    }

    async onApplicationShutdown(signal?: string) {
        await this.users.destroy()
        await this.profiles.destroy()
    }

    async guestAuth() {

        const user = await this.users.createUser(),
            token = createJWTAuthToken(user.id.toString())

        return { user, token }

    }

}