import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { InAppPurchasesFactory } from "./factory/InAppPurchases.factory";
import { PaywallAccessHandler, PaywallAccessHandlersRegistry, PaywallAccessPermission } from "../types/model/Paywall.model";

@Injectable()
export class PaywallProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private iap: InAppPurchasesFactory

    constructor(){
        this.iap = new InAppPurchasesFactory()
    }

    async onApplicationBootstrap() {
        await this.iap.init()
    }

    async onApplicationShutdown(signal?: string) {
        await this.iap.destroy()
    }

    private registry: PaywallAccessHandlersRegistry = {}

    setup(
        name: string,
        requiredProducts: RegExp,
        handler: PaywallAccessHandler
    ) {
        this.registry[name] = { requiredProducts, handler }
    }

    async hasAccess(
        userId: string,
        name: string
    ): Promise<PaywallAccessPermission> {

        const access = this.registry[name]

        if(!access) return { limited: false }
        else {
            const subs = await this.iap.getSubscriptions(userId, true)
            if(subs.find(p => p.type.match(access.requiredProducts))) return { limited: false }
            return await access.handler(userId)
        }

    }

    async executeAllPendingTransfers(
        uids: string[]
    ){

        return await this.iap.scheduleTransfersExecution(uids)

    }

}