import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { config } from 'dotenv'
import { CacheClient } from "../modules/CacheClient.module";
import { ENV_CONFIG_CHANGES_CHANNEL, ENV_CONFIG_IGNORED_KEYS } from "../constants/EnvConfig.constants";
import { IEnvConfigChangeMessage } from "../types/model/EnvConfig.model";
import { DLM } from "../modules/DistributedLock.module";

@Injectable()
export class ServiceConfigurationProvider implements OnApplicationBootstrap, OnApplicationShutdown {

    private cache: CacheClient

    constructor(){
        this.cache = new CacheClient()
        this.loadEnvironmentVariables();
    }

    private envconf_unsub?: { cancel: () => void }

    async onApplicationBootstrap() {

        this.envconf_unsub = await this.cache.subscribe(ENV_CONFIG_CHANGES_CHANNEL, this.procExternalEnvVarChangeMessage.bind(this))
    }

    private procExternalEnvVarChangeMessage(msg: IEnvConfigChangeMessage) {
        this.modifyEnvironmentVariable(msg.key, msg.value)
    }

    async onApplicationShutdown(signal?: string) {
        if(this.envconf_unsub) this.envconf_unsub.cancel()
    }

    private loadEnvironmentVariables(): void {
        config();
    }

    private persistEnvironmentVariable(key: string, value: string): void {

        let file = readFileSync(join(process.cwd(), '.env')).toString();

        const rgx = new RegExp(`${key}\\=.*$`, 'gm'),
            hasMatch = rgx.test(file);

        if(!hasMatch) file += `\n${key}=${value}`;
        else file = file.replace(rgx, `${key}=${value}`);

        writeFileSync(join(process.cwd(), '.env'), file);

    }

    async modifyEnvironmentVariable(key: string, value: string): Promise<void> {

        if(ENV_CONFIG_IGNORED_KEYS.includes(key)) return;

        const lock = await DLM.acquire(['envconf_update'])

        try {

            process.env[key] = value;
            this.persistEnvironmentVariable(key, value);
            if(this.envChangeCallbacks[key]) this.envChangeCallbacks[key].forEach(cb => cb(value))

        } finally {

            await DLM.release(lock)
        
        }

    }

    private envChangeCallbacks: {[key: string]: ((value: string) => void)[]} = {}

    onEnvironmentVariableChange(key: string, callback: (value: string) => void): void {
        if(!this.envChangeCallbacks[key]) this.envChangeCallbacks[key] = [];
        this.envChangeCallbacks[key].push(callback);
    }

}