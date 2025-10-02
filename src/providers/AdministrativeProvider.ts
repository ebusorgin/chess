
import {HttpException, HttpStatus, Injectable, OnApplicationBootstrap, OnApplicationShutdown} from "@nestjs/common";
import {ProfilesFactory} from "./factory/Profiles.factory";
import {RatingsFactory} from "./factory/Ratings.factory";
import {ProfileSettingsFactory} from "./factory/ProfileSettings.factory";
import {UsersFactory} from "./factory/Users.factory";
import {ExternalUserAuthFactory} from "./factory/ExternalAuth.factory";
import {FriendshipsFactory} from "./factory/Friendships.factory";
import {InAppPurchasesFactory} from "./factory/InAppPurchases.factory";
import {CacheClient} from "../modules/CacheClient.module";
import {ServiceMessaging} from "../modules/events/mq/ServiceMessaging.module";
import {AdministrationFactory} from "./factory/Administration.factory";
import { createJWTAuthToken } from "./guards/JWTAuth.provider";
import {
    ENV_CONFIG_CHANGES_CHANNEL,
    ENV_CONFIG_EDITABLE_KEYS,
    ENV_CONFIG_IGNORED_KEYS
} from "../constants/EnvConfig.constants";
import {IEnvConfigChangeMessage} from "../types/model/EnvConfig.model";
import {DbUser} from "../model/db/User.dbmodel";
import {DbAppMetrics} from "../model/db/Metrics.dbmodel";

@Injectable()
export class AdministrativeProvider implements OnApplicationBootstrap, OnApplicationShutdown {
    public admin: AdministrationFactory;
    private profiles: ProfilesFactory;

    private ratings: RatingsFactory;
    private settings: ProfileSettingsFactory;
    private users: UsersFactory;
    private extauth: ExternalUserAuthFactory;
    private friends: FriendshipsFactory
    private purchases: InAppPurchasesFactory
    private cache: CacheClient;
    private mq: ServiceMessaging

    constructor(){
        this.admin = new AdministrationFactory()
        this.profiles = new ProfilesFactory()
        this.ratings = new RatingsFactory()
        this.settings = new ProfileSettingsFactory()
        this.users = new UsersFactory()
        this.extauth = new ExternalUserAuthFactory()
        this.friends = new FriendshipsFactory()
        this.purchases = new InAppPurchasesFactory()
        this.cache = new CacheClient()
        this.mq = new ServiceMessaging()
    }

    async onApplicationBootstrap() {
        await Promise.all([
            this.admin.init(),
            this.users.init(),
            this.extauth.init(),
            this.friends.init(),
            this.profiles.init(),
            this.ratings.init(),
            this.purchases.init(),
            this.settings.init()
        ])
    }

    async onApplicationShutdown(signal?: string) {
        await Promise.all([
            this.admin.destroy(),
            this.users.destroy(),
            this.extauth.destroy(),
            this.friends.destroy(),
            this.profiles.destroy(),
            this.ratings.destroy(),
            this.purchases.destroy(),
            this.settings.destroy()
        ])
    }
    async getCountOnlineUsers() {
        return {
            online:await this.admin.getCountUserOnline(),
            waitMatch:await this.countUsersWaitingMatchmaking(),
        }
    }
    async getUserActivity() {
        return {
            gamesPlayed:await this.admin.countGamesPlayed(),
            adminLogs:await this.admin.getAdminEventLogs(0,10)
        };
    }
    async findGameById(id) {
        return await this.admin.findGameById(id)
    }
    async getMetrics(start: number, end: number){
        return {
            metrics:await this.admin.getMetrics(start,end),
        }
    }
    async countUsersWaitingMatchmaking() {
        return await this.cache.llen('mmqueue');
    }

    async getEnvironments() {
        return ENV_CONFIG_EDITABLE_KEYS.reduce((config, key) => {
            config[key] = process.env[key];
            return config;
        }, {} as Record<string, string | undefined>);
    }
    async updateEnvironments(environments: Record<string, string>) {
        const updatedEnv: Record<string, string> = {};
        const oldEnv = await this.getEnvironments();

        const changedKeys = ENV_CONFIG_EDITABLE_KEYS.filter(key => {
            return environments[key] !== undefined && environments[key] !== oldEnv[key];
        });



        for (const key of changedKeys) {
            const newVal = environments[key];
            const newValStr = String(newVal);
            process.env[key] = newValStr;
            updatedEnv[key] = newValStr;
            const message: IEnvConfigChangeMessage = { key, value: newValStr };

            await this.cache.publish(ENV_CONFIG_CHANGES_CHANNEL, message);

        }

        return updatedEnv;
    }

    async authAdmin(username:string,password:string) {
        const {role, token} = await this.admin.authAdmin(username,password);
        return {role, token}

    }



    async getProfilesByIds(ids: [number]) {
        return await this.admin.getProfilesByIds(ids);
    }
    async findProfiles(displayName: string) {
        return await this.admin.findProfiles(displayName);
    }

}