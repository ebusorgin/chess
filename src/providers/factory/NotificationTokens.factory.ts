import { In, MoreThanOrEqual } from "typeorm";
import { DbNotificationToken } from "../../model/db/NotificationToken.dbmodel";
import { DbUser } from "../../model/db/User.dbmodel";
import { validateSafeSQLParam } from "../../model/helpers/Validators";
import { extractDeviceFingerprintData } from "../../modules/helpers/DeviceFingerprint.helpers";
import { InvalidParameterError } from "../../types/errors/InvalidParameter.errors";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { NOTIFICATION_TOKEN_EXPIRY } from "../../constants/NotificationTokens.constrants";


export class NotificationTokensFactory 
extends DatabaseEntityFactory {

    constructor(){
        super([DbNotificationToken, DbUser])
    }

    async getUserTokens(userIds: number[], type?: string){
        let query = this.db.connection.createQueryBuilder()
            .select()
            .from(DbNotificationToken, 'token')
            .where(`token."userId" IN (${userIds.join(',')})`)
            .andWhere('token."updatedAt" > :expiry', { expiry: Date.now() - NOTIFICATION_TOKEN_EXPIRY })
            .distinctOn(['token."userId"', 'token."dev"', 'token."type"'])
        
        if(type) query = query.andWhere('token.type = :type', { type })

        return (await query.getRawMany()).map(t => ({
            id: +t.id,
            userId: +t.userId,
            type: t.type,
            value: t.value,
            dev: t.dev,
            updatedAt: +t.updatedAt
        })) as DbNotificationToken[]

    }

    async getTokenByValue(type: string, value: string) {
        return await this.db.getOne(DbNotificationToken, { where: { value, type } })
    }

    async tryChangeTokenOwnership(type: string, value: string, toUserId: number) {

        const another_owner = await this.getTokenByValue(type, value)
        if(another_owner && another_owner.userId != toUserId) {
            another_owner.userId = toUserId
            another_owner.updatedAt = Date.now()
            await this.db.save(DbNotificationToken, another_owner)
            return another_owner
        } else return null

    }

    async upsertToken(userId: number, type: string, value: string, dev: string) {
        if(!validateSafeSQLParam(type) || !validateSafeSQLParam(value))
            throw new InvalidParameterError('Invalid upsertToken Parameters: '+JSON.stringify({ type, value }))
        const fp = extractDeviceFingerprintData(dev)
        if(!fp)
            throw new InvalidParameterError('Could not extract device info from fingerprint: '+dev)

        const another_owner = await this.tryChangeTokenOwnership(type, value, userId)
        if(another_owner) return another_owner
        
        const existing = (await this.getUserTokens([userId], type))
            .find(
                token => token.type == type &&
                (
                    extractDeviceFingerprintData(token.dev) || { platform: fp.platform }
                ).platform == fp.platform
            )
        
        if(existing) {
            existing.value = value
            existing.dev = dev
            existing.updatedAt = Date.now()
            await this.db.save(DbNotificationToken, existing)
            return existing
        } else return await this.addToken(userId, type, value, dev, false)
    }

    async addToken(userId: number, type: string, value: string, dev: string, tryExisting: boolean = true) {
        if(!validateSafeSQLParam(type) || !validateSafeSQLParam(value))
            throw new InvalidParameterError('Invalid addToken Parameters: '+JSON.stringify({ type, value }))
        const fp = extractDeviceFingerprintData(dev)
        if(!fp)
            throw new InvalidParameterError('Could not extract device info from fingerprint: '+dev)

        const another_owner = await this.tryChangeTokenOwnership(type, value, userId)
        if(another_owner) return another_owner

        if(tryExisting){
            const existing = await this.getUserTokens([userId], type)
            if(existing.length) for(let ex of existing)
                if(ex.value == value) {
                    if(ex.platform != fp.platform) {
                        ex.dev = dev
                        ex.updatedAt = Date.now()
                        await this.db.save(DbNotificationToken, ex)
                    }
                    return ex
                }
        }
        const token = new DbNotificationToken()
        token.type = type
        token.userId = userId
        token.value = value
        token.dev = dev
        token.platform = (extractDeviceFingerprintData(dev) || { platform: '' }).platform
        token.updatedAt = Date.now()
        await this.db.save(DbNotificationToken, token)
        return token
    }

    async removeTokens(userId: number, dev: string, type?: string){
        if(type && !validateSafeSQLParam(type))
            throw new InvalidParameterError('Invalid removeTokens parameter: '+JSON.stringify({ type }))
        const fp = extractDeviceFingerprintData(dev)
        if(!fp)
            throw new InvalidParameterError('Could not extract device info from fingerprint: '+dev)
        return await this.db.delete(DbNotificationToken, { userId, type, platform: In([fp.platform, '']) })
    }

    async invalidateTokens(tokens: string[], type?: string) {

        await this.db.updateMany(DbNotificationToken, { updatedAt: 0 }, { value: In(tokens), type })

    }

    async listOfflineUsersTokens(
        limit: number,
        userIdOffset: number,
        options: { dev?: string, type?: string, includeOnlineUsers?: boolean } = {}
    ) {

        const { dev, type, includeOnlineUsers } = options

        let query = this.db.connection
            .createQueryBuilder()
            .select('token.*')
            .from(DbNotificationToken, 'token')
            .leftJoin(DbUser, 'user', 'user.id = token."userId"')
            .andWhere('"user".id > :userIdOffset', { userIdOffset })
            .andWhere('token."updatedAt" > :expiry', { expiry: Date.now() - NOTIFICATION_TOKEN_EXPIRY })
            .limit(limit)
            .orderBy('"user".id', 'ASC')
            .addOrderBy('token."updatedAt"', 'DESC')

        if(dev) query = query.andWhere('token.platform = :dev', { dev })
        if(type) query = query.andWhere('token.type = :type', { type })
        if(!includeOnlineUsers) query = query.andWhere('"user"."isOnline" = 0')

        const tokens = (
            await query.getRawMany()
        ) as Record<keyof DbNotificationToken, string>[]

        return tokens.map(t => ({
            token: t.value,
            type: t.type,
            userId: +t.userId,
            dev: t.dev,
            platform: t.platform
        }))

    }

}