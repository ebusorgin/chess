import { forwardRef, Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ServiceNotificationsProvider } from "../ServiceNotifications.provider";
import { Context, Telegraf } from "telegraf";
import { ServiceNotification } from "../events/Notifications.events";
import { NotificationChannelsFactory } from "../factory/NotificationChannels.factory";
import { INotificationChannel } from "../../types/model/NotificationChannel.model";
import { ExtraReplyMessage } from "telegraf/typings/telegram-types";
import { CallbackQuery, Update } from "telegraf/typings/core/types/typegram";


@Injectable()
export class TelegramNotificationsProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private instance: Telegraf
    private unsub_handlers: (() => void)[]
    private channels: NotificationChannelsFactory
    private channels_cache?: INotificationChannel[]

    constructor(
        @Inject(forwardRef(() => ServiceNotificationsProvider))
        private notifications: ServiceNotificationsProvider
    ){
        const token = process.env.TELEGRAM_API_TOKEN
        if(typeof(token) != 'string') throw new Error('Telegram bot API token is not present in ENV')
        this.instance = new Telegraf(token)
        this.unsub_handlers = []
        this.channels = new NotificationChannelsFactory()
    }

    async onApplicationBootstrap() {
        await this.channels.init()
        //warmup internal cache
        await this.getNotificationChannels()
        await this.setup()
        await this.instance.launch()
    }

    async onApplicationShutdown(signal?: string) {
        this.unsub_handlers.map(_ => _())
        this.instance.stop()
    }

    private async setup() {

        this.unsub_handlers.push(
            await this.handleExternalErrorMessages(),
            await this.handleServiceStartupMessages(),
            await this.handleExternalResponseErrorMessages(),
            await this.handleExternalInfoMessages(),
        )

        this.initUserChannelSubscriptionFlow()
        this.initChannelModeSwitch()

    }

    private async upsertChannelFromContext(ctx: Context<Update>, overrides?: Partial<INotificationChannel>) {

        const channel = await this.channels.upsertChannel({
            ...(overrides || {}),
            type: 'telegram',
            channelId: ctx.chat!.id.toString(),
        })
        if(!this.channels_cache) this.channels_cache = [channel]
        else if(!this.channels_cache.find(c => c.channelId == channel.channelId && c.type == channel.type))
            this.channels_cache.push(channel)
        else this.channels_cache.map((ch, idx) => {
            if(ch.channelId == channel.channelId && ch.type == channel.type)
                this.channels_cache![idx] = channel
        })
        return channel

    }

    private greetingFromCtx(ctx: Context<Update>){

        return `Hello, ${ctx.from ? ctx.from.first_name : ctx.chat!.id} !`

    }

    private messageChannelControls(channel: INotificationChannel): ExtraReplyMessage {

        return {

            parse_mode: 'Markdown',
            disable_notification: channel.mode == 'silent',
            reply_markup: {
                inline_keyboard: [
                    [
                        {
                            text: channel.mode == 'silent' ? 'Unmute' : 'Mute',
                            callback_data: `${(
                                channel.mode == 'silent' ? 'unmute' : 'mute'
                            )}:${channel.channelId}`
                        }
                    ]
                ]
            }

        }

    }

    private initUserChannelSubscriptionFlow(){

        this.instance.command('start', async ctx => {
            try {
                await this.upsertChannelFromContext(ctx)
            } catch(ex) {
                this.instance.telegram.sendMessage(ctx.chat.id, 'error: '+(ex as Error).stack)
            } finally {
                this.instance.telegram.sendMessage(ctx.chat.id, this.greetingFromCtx(ctx))
            }
        })

    }

    private async getNotificationChannels(){

        if(this.channels_cache) return this.channels_cache
        this.channels_cache = await this.channels.getChannels('telegram')
        return this.channels_cache!

    }

    private async broadcastMessage(text: string, extra?: ExtraReplyMessage) {

        const channels = await this.getNotificationChannels()
        channels.map(ch => {

            this.instance.telegram.sendMessage(
                ch.channelId, text, {
                    ...extra,
                    ...this.messageChannelControls(ch)
                }
            ).catch((err) => {
                console.error(text)
                console.error('Could not send above Telegram message:', err)
                this.instance.telegram.sendMessage(
                    ch.channelId,
                    'Attempted to send undeliverable service notification. '+
                    'See Telegram notifier service logs for more info about the message', {
                        ...extra,
                        ...this.messageChannelControls(ch)
                    }
                )
            })

        })

    }

    private initChannelModeSwitch(){

        const expr = /^(?<action>((un)?mute))\:(?<chatId>(\-?(\d+)))$/

        this.instance.action(expr, async ctx => {

            let query = ctx.callbackQuery as CallbackQuery.DataQuery,
                match = query.data!.match(expr)!,
                action = match.groups!.action,
                channel = await this.upsertChannelFromContext(ctx, { mode: action == 'mute' ? 'silent' : 'normal' })

            const text = action == 'mute' ?
                'Muted! All further messages will be delivered in silent mode' :
                'Unmuted! All futher messages will arrive with sound notification'

            ctx.reply(
                text,
                this.messageChannelControls(channel)
            )

        })

    }

    private async handleExternalInfoMessages(){

        const unsub = await this.notifications.subscribeToExternalNotifications(
            'info',
            async (msg: ServiceNotification<{ text: string, source?: string }>) => {

                const { text, source } = msg.data

                this.broadcastMessage(`${source ? 'Message from '+source+':' : 'Message from an unknown source:'}\n\n${
                    text
                }`)

            }
        )

        return unsub

    }

    private async handleExternalErrorMessages() {

        const unsub = await this.notifications.subscribeToExternalNotifications(
            'error',
            async (msg: ServiceNotification<{ reason: string, source?: string }>) => {

                const { reason, source } = msg.data

                this.broadcastMessage(`Error${ source ? ' in "'+source+'"' : ''}:\n\`\`\`\n${
                    reason
                }\n\`\`\``)

            }
        )

        return unsub

    }

    private async handleExternalResponseErrorMessages() {

        const unsub = await this.notifications.subscribeToExternalNotifications(
            'response_error',
            async(msg: ServiceNotification<{ text: string }>) => {
                this.broadcastMessage(msg.data.text)
            }
        )

        return unsub

    }

    private async handleServiceStartupMessages(){

        const unsub = await this.notifications.subscribeToExternalNotifications(
            'startup',
            async (msg: ServiceNotification<{ message: string }>) => {
                this.broadcastMessage(msg.data.message)
            }
        )

        return unsub

    }

}