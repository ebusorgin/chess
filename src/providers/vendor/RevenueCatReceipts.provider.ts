import { forwardRef, Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { InAppPurchasesFactory } from "../factory/InAppPurchases.factory";
import { RevenueCatTypes } from "../../types/model/vendor/revenuecat/RevenueCatTypes.model";
import { ServiceNotificationsProvider } from "../ServiceNotifications.provider";
import axios, { AxiosError } from 'axios'
import { randomUUID } from "crypto";

const LIFETIME_SUBSCRIPTION_PERIOD = 365 * 86_400_000 * 200 // 200 years
const LIMITED_SUBSCRIPTION_MAX_GRACE_PERIOD = 60 * 86_400_000 // 60 days

const APP_USERID_SYNC_BATCH_SIZE = 20
const APP_USERID_SYNC_INTERVAL = 1_000

@Injectable()
export class RevenueCatReceiptsProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private iap: InAppPurchasesFactory
    private active: boolean

    constructor(
        @Inject(forwardRef(() => ServiceNotificationsProvider))
        private notifier?: ServiceNotificationsProvider
    ){

        this.iap = new InAppPurchasesFactory()
        this.active = true

    }

    private anonRecipientsOffset : number = 0

    private async procPendingTransfers() {

        if(!this.active) return

        const recipients = await this.iap.getPendingTransferRecipients(APP_USERID_SYNC_BATCH_SIZE, this.anonRecipientsOffset),
            start = Date.now()
            
        if(recipients.length) {
            
            this.anonRecipientsOffset += recipients.length

            console.log('Processing pending transfers for', recipients.length, 'recipients')
            console.log(recipients)

            for(let recipient of recipients) {

                try {
                    const resolved_to_user_id = await this.getUserIdFromAlias(recipient)
                    if(resolved_to_user_id && resolved_to_user_id != recipient) {
                        const count = await this.iap.resolveTransfers(recipient, resolved_to_user_id)
                        console.log('Resolved', count, 'pending transfers for', recipient, '/', resolved_to_user_id)
                    } else {
                        console.log('Failed to resolve user ID for alias', recipient)
                        this.notifier && this.notifier.notify('info', {
                            source: 'RevenueCatReceiptsProvider',
                            text: `Failed to process transaction transfers for recipient \`${recipient}\`:\n${
                                'Could not determine user ID from alias using external RC API call;\n\n' +
                                'Timestamp: \`' + Date.now() + '\`'
                            }`
                        })
                        await this.iap.returnPendingTransfersTo(recipient)
                    }
                } catch(ex) {
                    await this.iap.returnPendingTransfersTo(recipient)
                    this.notifier && this.notifier.notify('info', {

                        source: 'RevenueCatReceiptsProvider',
                        text: `Failed to process transaction transfers for recipient \`${recipient}\`:\n\`\`\`${
                            (ex as Error).message
                        }\`\`\``

                    })
                    break;
                }
                

            }

        } else this.anonRecipientsOffset = 0

        setTimeout(
            () => this.procPendingTransfers(),
            recipients.length
            ? APP_USERID_SYNC_INTERVAL * recipients.length - (Date.now() - start)
            : 1_000
        )

    }

    async onApplicationBootstrap(procPendingTransfers: boolean = true) {
        await this.iap.init()
        if(procPendingTransfers)
            this.procPendingTransfers()
    }

    async onApplicationShutdown(signal?: string) {
        this.active = false
        await this.iap.destroy()
    }

    private async processInitialOrRenewalPurchase(trx: RevenueCatTypes.ISubscriptionWebhookEvent) {

        const trxId = this.getOriginalTransactionId(trx)

        if(!trxId) throw new Error('Transaction ID not found in the event')

        const user_id = this.getUserIdFromSubscriberAttributes(trx.subscriber_attributes)

        const sub = await this.iap.updateSubscription(
            trx.app_user_id!,
            user_id || this.getUserAliasById(trx.app_user_id!, trx.aliases),
            trx.product_id,
            trxId,
            trx.expiration_at_ms! + (
                trx.type == 'TEMPORARY_ENTITLEMENT_GRANT' ? 0 : LIMITED_SUBSCRIPTION_MAX_GRACE_PERIOD
            ),
        )

        const recipient = +trx.app_user_id || user_id || trx.aliases.find(a => +a)

        if(!recipient) {
            console.log('Queueing IAP transfers from', trx.app_user_id, 'to unknown recipient')
            await this.iap.scheduleTransfers(trx.app_user_id, trx.aliases.length ? trx.aliases[0] : '0')
        } else if(recipient && recipient != trx.app_user_id) {
            await this.iap.changeSubscriptionsOwnership(
                trx.app_user_id, this.getUserAliasById(trx.app_user_id, trx.aliases),
                recipient.toString(), this.getUserAliasById(recipient.toString(), trx.aliases)
            )
            // unschedule transfer purchase on renewal event with determined user_id
            const purchase_id = this.getOriginalTransactionId(trx)
            if(purchase_id) await this.iap.unschedulePurchaseTransfers(purchase_id)
        }

        return sub
    }

    private async processLifetimeSubscription(trx: RevenueCatTypes.ISubscriptionWebhookEvent) {

        const trxId = this.getOriginalTransactionId(trx)

        if(!trxId) throw new Error('Transaction ID not found in the event')

        const user_id = this.getUserIdFromSubscriberAttributes(trx.subscriber_attributes)

        const sub = await this.iap.updateSubscription(
            trx.app_user_id!,
            user_id || this.getUserAliasById(trx.app_user_id!, trx.aliases),
            trx.product_id,
            trxId,
            Date.now() + LIFETIME_SUBSCRIPTION_PERIOD,
        )

        const recipient = user_id || +trx.app_user_id || trx.aliases.find(a => +a)

        if(!recipient) {
            console.log('Queueing IAP transfers from', trx.app_user_id, 'to unknown recipient')
            await this.iap.scheduleTransfers(trx.app_user_id, trx.aliases.length ? trx.aliases[0] : '0')
        } else if(recipient && recipient != trx.app_user_id) this.iap.changeSubscriptionsOwnership(
            trx.app_user_id, this.getUserAliasById(trx.app_user_id, trx.aliases),
            recipient.toString(), this.getUserAliasById(recipient.toString(), trx.aliases)
        )

        return sub
    }

    private async processCancellation(trx: RevenueCatTypes.ISubscriptionWebhookEvent) {

        const trxId = this.getOriginalTransactionId(trx)

        if(!trxId) throw new Error('Transaction ID not found in the event')

        await this.iap.unschedulePurchaseTransfers(trxId)

        const user_id = this.getUserIdFromSubscriberAttributes(trx.subscriber_attributes)
        
        return await this.iap.updateSubscription(
            trx.app_user_id!,
            user_id || this.getUserAliasById(trx.app_user_id!, trx.aliases),
            trx.product_id,
            trxId,
            trx.expiration_at_ms || Date.now()
        )
    }

    private getOriginalTransactionId(trx: RevenueCatTypes.ISubscriptionWebhookEvent) {
        return trx.original_transaction_id || trx.transaction_id
            ? trx.transaction_id.replace(/\.+\d+$/, '')
            : null
    }

    private async processExpiration(trx: RevenueCatTypes.ISubscriptionWebhookEvent) {

        const originalTransactionId = this.getOriginalTransactionId(trx)

        if(!originalTransactionId) return

        const original = await this.iap.getSubscriptionByTransactionId(originalTransactionId)

        if(!original) return

        const user_id = this.getUserIdFromSubscriberAttributes(trx.subscriber_attributes)

        await this.iap.updateSubscription(
            trx.app_user_id, user_id || null, trx.product_id, original.purchase_id, Date.now()
        );
        await this.iap.unschedulePurchaseTransfers(original.purchase_id)

        return original

    }

    private getUserAliasById(app_user_id: string | null, aliases: string[]) {

        if((!aliases || !aliases.length)) return app_user_id
        if(!app_user_id) return aliases.find(a => !!a) || null
        return aliases.find(a => !!a && a !== app_user_id) || null

    }

    private async processTransfer(trx: RevenueCatTypes.ISubscriptionWebhookEvent) {

        const user_id = this.getUserIdFromSubscriberAttributes(trx.subscriber_attributes)

        const from = trx.transferred_from.find(tf => +tf),
            to = trx.transferred_to.find(tt => +tt) || user_id || '0'
        if(!from) throw new Error(
            'Transfer transaction must have a numeric user identifier in "transferred_from" list'
        )

        if(to == '0') {
            if(trx.transferred_to.length < 1) throw new Error(
                'Transfer transaction must have at least one user identifier in "transferred_to" list'
            )
            console.log('Queueing IAP transfers from', trx.transferred_from, 'to', trx.transferred_to)
            return await this.iap.scheduleTransfers(from, trx.transferred_to[0])
        }
        
        return await this.iap.changeSubscriptionsOwnership(
            from, this.getUserAliasById(from, trx.transferred_from),
            to, this.getUserAliasById(to, trx.transferred_to)
        )
    }

    async processTransactionEvent(trx: RevenueCatTypes.IPurchaseWebhookEvent) {

        const trxId = trx.id || trx.uuid || randomUUID()

        try {

            if(trx.app_user_id)
            await this.iap.logTransactionEvent(trx.type, trxId, trx.app_user_id, this.getUserAliasById(trx.app_user_id, trx.aliases))

            switch(trx.type) {

                case 'INITIAL_PURCHASE':
                case 'RENEWAL':
                case 'TEMPORARY_ENTITLEMENT_GRANT':
                    const renewing = await this.processInitialOrRenewalPurchase(trx as RevenueCatTypes.ISubscriptionWebhookEvent);
                    console.log('Processed', trx.type, 'transaction: resulting entry ID:', renewing.id)
                    break;

                case 'NON_RENEWING_PURCHASE':
                    const lifetime = await this.processLifetimeSubscription(trx as RevenueCatTypes.ISubscriptionWebhookEvent);
                    console.log('Processed', trx.type, 'transaction: resulting entry ID:', lifetime.id)
                    break;

                case 'CANCELLATION':
                    const cancelled = await this.processCancellation(trx as RevenueCatTypes.ISubscriptionWebhookEvent);
                    console.log('Processed', trx.type, 'transaction: resulting entry ID:', cancelled.id)
                    break;

                case 'EXPIRATION':
                    const expired = await this.processExpiration(trx as RevenueCatTypes.ISubscriptionWebhookEvent);
                    console.log('Processed', trx.type, 'transaction: resulting entry ID:', expired ? expired.id : null)
                    break;

                case 'TRANSFER':
                    const transferred = await this.processTransfer(trx as RevenueCatTypes.ISubscriptionWebhookEvent);
                    console.log('Processed', trx.type, 'transaction: resulting entries:', transferred.affected)
                    break;

                default:
                    console.log('Unhandled transaction type:', trx.type)
                    break;

            }

        } catch(ex) {
            this.notifier && this.notifier.notify('info', {
                source: 'RevenueCatReceiptsProvider',
                text: `Failed to process transaction ${trxId}:\n\`\`\`${
                    (ex as Error).stack
                }\`\`\`\n\nTRX:\`\`\`${
                    JSON.stringify(trx)
                }\`\`\``
            })
        }
        
            
    }

    private getUserIdFromSubscriberAttributes(subscriber_attributes?: RevenueCatTypes.ISubscriber['subscriber_attributes']) {

        if(!subscriber_attributes) return undefined

        if(
            subscriber_attributes.user_id &&
            +subscriber_attributes.user_id.value
        ) return subscriber_attributes.user_id.value
        else return undefined
    }

    async getUserIdFromAlias(alias: string): Promise<string | undefined> {

        const result = await this.getSubscriberByAlias(alias)

        if(!result) return undefined

        const fromAttributes = this.getUserIdFromSubscriberAttributes(result.subscriber_attributes)
        if(fromAttributes) return fromAttributes

        if(+result.original_app_user_id) return result.original_app_user_id
        if(+result.app_user_id) return result.app_user_id

        return undefined

    }

    async getSubscriberByAlias(alias: string): Promise<RevenueCatTypes.ISubscriber | undefined> {

        try {

            const res = await axios.get(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(alias)}`, {
                headers: {
                    Authorization: `Bearer ${process.env.PURCHASE_BROKER_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            })
    
            return res.data.subscriber

        } catch(ex) {
            if((ex as AxiosError).response?.status === 404) return undefined
            throw ex
        }

    }

    async assignUserIdToAlias(app_user_id: string, alias: string) {

        try {

            const res = await axios.post(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(alias)}/alias`, {
                new_app_user_id: app_user_id
            }, {
                headers: {
                    Authorization: `Bearer ${process.env.PURCHASE_BROKER_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            })
    
            return res.data

        } catch(ex) {

            console.error('Response data:', (ex as AxiosError).response?.data)
            throw ex

        }

    }

}