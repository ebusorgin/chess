import { OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { CacheClient } from "../modules/CacheClient.module";
import { UsersFactory } from "./factory/Users.factory";
import { IUserActivityUpdate } from "../types/events/service/ActivityUpdates.events";
import { DLM } from "../modules/DistributedLock.module";

export class OnlineActivityTrackingProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private users: UsersFactory
    private cache: CacheClient
    private updates_unsub?: () => void

    constructor(){
        this.users = new UsersFactory()
        this.cache = new CacheClient()
    }

    async onApplicationBootstrap() {
        await this.users.init()
        await this.subscribeToActivityUpdates()
    }

    async onApplicationShutdown(signal?: string) {
        if(this.updates_unsub) this.updates_unsub()
        await this.users.destroy()
    }

    async getUsersLastOnline(userIds: number[]) {

        return await this.users.getUsersOnline(userIds)

    }

    private async subscribeToActivityUpdates(){

        this.updates_unsub = (await this.cache.subscribe('activity', async (message: IUserActivityUpdate) => {

            await this.users.updateLastOnline(
                message.userId,
                message.type == 'online' ? true :
                message.type == 'offline' ? false : false,
                Date.now()
            )

        })).cancel
    
    }

}