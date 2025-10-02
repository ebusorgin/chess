import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { NotificationTokensFactory } from "./factory/NotificationTokens.factory";
import { RecurringNotificationsFactory } from "./factory/RecurringNotifications.factory";


@Injectable()
export class PushNotificationsProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private tokens: NotificationTokensFactory
    private recurring: RecurringNotificationsFactory

    constructor(){
        this.tokens = new NotificationTokensFactory()
        this.recurring = new RecurringNotificationsFactory()
    }

    async onApplicationBootstrap() {
        await this.tokens.init()
        await this.recurring.init()
    }

    async onApplicationShutdown(signal?: string) {
        await this.tokens.destroy()
        await this.recurring.destroy()
    }

    async upsertToken(
        userId: number,
        type: string,
        value: string,
        dev: string
    ){
        const [token] = await Promise.all([
            this.tokens.upsertToken(userId, type, value, dev),
            this.recurring.synchronizeUserRecurringHandlers(userId)
        ])
        return token
    }

    async addToken(userId: number, type: string, value: string, dev: string){
        return await this.tokens.addToken(userId, type, value, dev)
    }

    async removeTokens(userId: number, dev: string, type: string){
        return await this.tokens.removeTokens(userId, dev, type)
    }

}