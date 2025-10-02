import { DbNotificationChannel } from "../../model/db/NotificationChannel.dbmodel";
import { INotificationChannel } from "../../types/model/NotificationChannel.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";


export class NotificationChannelsFactory
extends DatabaseEntityFactory {

    constructor(){
        super([DbNotificationChannel])
    }

    async getChannels(type: string) {

        return await this.db.getMany(DbNotificationChannel, { where: { type }})

    }

    async upsertChannel(channel: Omit<INotificationChannel, 'createdAt' | 'mode'> & { mode?: string }){

        const { type, channelId, mode } = channel

        const existing = await this.db.getOne(DbNotificationChannel, { where: { channelId, type }})
        if(existing) {
            existing.mode = mode || existing.mode
            await this.db.save(DbNotificationChannel, existing)
            return existing
        } else {
            const channel = new DbNotificationChannel()
            channel.channelId = channelId,
            channel.mode = mode || 'normal'
            channel.type = type
            channel.createdAt = Date.now()
            await this.db.save(DbNotificationChannel, channel)
            return channel
        }

    }

    async deleteChannel(channelId: string, type: string) {

        await this.db.delete(DbNotificationChannel, { channelId, type })

    }

}