import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { CacheClient } from "../modules/CacheClient.module";
import { DEFAULT_METRICS_PERIOD } from "../constants/Metrics.constants";
import { MetricsFactory } from "./factory/Metrics.factory";
import { AppMetricsHitMessage } from "../types/model/Metrics.model";

@Injectable()
export class AppMetricsCollector
implements OnApplicationBootstrap, OnApplicationShutdown {

    private cache: CacheClient
    private metrics: MetricsFactory
    private sub_cancel?: () => void
    private rotation_interval?: NodeJS.Timeout

    private buffer: {
        [metrics_key: string]: {
            [subject_key: string]: [value: number, period: number, hits: number]
        }
    }

    constructor(){
        this.cache = new CacheClient()
        this.metrics = new MetricsFactory()
        this.buffer = {}
    }

    async onApplicationBootstrap() {
        await this.metrics.init()
        const sub = await this.cache.subscribe<AppMetricsHitMessage>('metrics', msg => this.handleMetricsHitMessage(msg))
        this.sub_cancel = () => sub.cancel()
        this.rotation_interval = setInterval(() => this.checkRotatingMetricsPeriods(), 1_000)
    }

    async onApplicationShutdown(signal?: string) {
        if(this.sub_cancel) this.sub_cancel()
        if(this.rotation_interval) clearInterval(this.rotation_interval)
        await this.metrics.destroy()
    }

    private prepareHitsBuffer(type: string, subject: string, value: number, periodInterval: number) {

        const iat = Date.now(),
            period = iat - iat % periodInterval

        if(!this.buffer[type] || !this.buffer[type][subject]) {
        
            this.buffer[type] = ({ [subject]: [value, period, 1] })
            return true // first hit in a period
        
        } else {

            const [ currentValue, currentPeriod ] = this.buffer[type][subject]

            if(currentPeriod != period) {

                console.log('Saving metrics entry', type, subject, Math.round(currentValue), currentPeriod)
                this.metrics.saveMetricsEntry(type, subject, Math.round(currentValue), currentPeriod)
                this.buffer[type][subject] = [value, period, 1]
                return true // first hit in a period
            
            } else return false // not a first hit in a period

        }

    }

    private async checkRotatingMetricsPeriods() {

        const iat = Date.now(),
            period = iat - iat % DEFAULT_METRICS_PERIOD

        for(const type in this.buffer) {
            for(const subject in this.buffer[type]) {
                
                const [ value, currentPeriod ] = this.buffer[type][subject]

                if(currentPeriod != period) {

                    console.log('Saving metrics entry', type, subject, Math.round(value), currentPeriod)
                    this.metrics.saveMetricsEntry(type, subject, Math.round(value), currentPeriod)
                    delete this.buffer[type][subject]

                }

            }
        }

    }

    private procAddHit(type: string, subject: string, value: number) {

        this.buffer[type][subject][0] += value;
        this.buffer[type][subject][2] += 1;
    
    }

    private procSetHit(type: string, subject: string, value: number) {

        this.buffer[type][subject][0] = value;
        this.buffer[type][subject][2] += 1;

    }

    private procMinHit(type: string, subject: string, value: number) {

        if(this.buffer[type][subject][0] > value)
            this.buffer[type][subject][0] = value;
        this.buffer[type][subject][2] += 1;

    }

    private procMaxHit(type: string, subject: string, value: number) {

        if(this.buffer[type][subject][0] < value)
            this.buffer[type][subject][0] = value;
        this.buffer[type][subject][2] += 1;

    }

    private procAvgHit(type: string, subject: string, newValue: number){

        let hits = this.buffer[type][subject][2] || 0,
            [value, period] = this.buffer[type][subject]

        const avg = value - (value / (hits + 1)) + (newValue / (hits + 1))

        this.buffer[type][subject] = [avg, period, hits + 1]
    
    }

    private handleMetricsHitMessage(msg: AppMetricsHitMessage) {

        const [ type, subject, action, value, periodInterval ] = msg

        const firstHit = this.prepareHitsBuffer(type, subject, value, periodInterval)

        if(firstHit) return;

        switch(action) {

            case 'add':
                this.procAddHit(type, subject, value)
                break;
            case 'set':
                this.procSetHit(type, subject, value)
                break;
            case 'min':
                this.procMinHit(type, subject, value)
                break;
            case 'max':
                this.procMaxHit(type, subject, value)
                break;
            case 'avg':
                this.procAvgHit(type, subject, value)
                break;

        }

    }

}

export class AppMetricsDispatcher {

    private cache: CacheClient

    constructor(){
        this.cache = new CacheClient()
    }

    async init() {
        await this.cache.connect()
    }

    async destroy(){
        await this.cache.close()
    }

    async hit(
        type: string,
        subject: string,
        action: 'set' | 'add' | 'min' | 'max' | 'avg',
        value: number,
        period: number = DEFAULT_METRICS_PERIOD
    ) {

        await this.cache.publish<AppMetricsHitMessage>('metrics', [type, subject, action, value, period])

    }

}