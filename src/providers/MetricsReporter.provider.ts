import { OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { MetricsFactory } from "./factory/Metrics.factory";


export class AppMetricsReporterProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private metrics: MetricsFactory

    constructor(){
        this.metrics = new MetricsFactory()
    }

    async onApplicationBootstrap() {
        await this.metrics.init()
    }

    async onApplicationShutdown(signal?: string) {
        await this.metrics.destroy()
    }

    async getMetrics(type: string, from: number = 0) {

        return await this.metrics.getMetrics(type, from)

    }

}