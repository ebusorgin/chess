import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { DesksFactory } from "./factory/Desks.factory";
import { DeskWinsCountersUpdateMessaging } from "./events/DeskWinsCounters.events";
import './events/bridge/DeskWinCounters.events'

@Injectable()
export class DesksProvider implements OnApplicationBootstrap, OnApplicationShutdown {

    private desks: DesksFactory
    private counter_upd_msg : DeskWinsCountersUpdateMessaging
    private counter_upd_unsub?: () => void

    constructor(){
        this.desks = new DesksFactory()
        this.counter_upd_msg = new DeskWinsCountersUpdateMessaging()
    }

    async onApplicationBootstrap() {
        await this.desks.init()
        this.initDeskWinsUpdateTrigger()
    }

    async onApplicationShutdown(signal?: string) {
        if(this.counter_upd_unsub) this.counter_upd_unsub()
        await this.desks.destroy()
    }

    private initDeskWinsUpdateTrigger(){
        const sub = this.counter_upd_msg.subscribe(async (msg) => {
            const { userId, wins } = msg
            await this.desks.updateCurrentDeskWinsCounter(userId, wins)
        })
        this.counter_upd_unsub = () => sub.unsubscribe()
    }

    async getActiveDesk(userId: number) {

        return await this.desks.getActiveDesk(userId)

    }

    async setActiveDesk(userId: number, desk_id: string){

        return await this.desks.setActiveDesk(userId, desk_id)

    }

    async listUserDesks(userId: number) {

        return await this.desks.listUserDesks(userId)

    }

}