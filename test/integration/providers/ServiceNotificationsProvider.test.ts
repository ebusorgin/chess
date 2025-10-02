import 'mocha'
import { ServiceNotificationsProvider } from '../../../src/providers/ServiceNotifications.provider'
import { ServiceNotification, ServiceNotificationMessaging } from '../../../src/providers/events/Notifications.events'
import { expect } from 'chai'

describe('ServiceNotificationsProvider integration testing', () => {

    const provider = new ServiceNotificationsProvider()

    before(async function(){

        await provider.onApplicationBootstrap()

    })

    after(async function(){

        await provider.onApplicationShutdown()

    })

    it('Send notification: should deliver to internal event broker', async function(){

        const result = await new Promise<ServiceNotification<{ foo: string }>>((resolve) => {

            const sub = new ServiceNotificationMessaging<{ foo: string }>()
                .subscribe(async (msg) => {
                    sub.unsubscribe()
                    resolve(msg)
                })

            provider.notify('dummy', { foo: 'bar' })

        })

        expect(result).not.undefined
        expect(result.type).eq('dummy')
        expect(result.internal).eq(true)
        expect(result.data).not.undefined
        expect(result.data.foo).eq('bar')

    })

    it('Subscribe to external notifications queue: should queue internal message & deliver', async function(){

        const result = await new Promise<ServiceNotification<{ foo: string }>>(async (resolve) => {

            const unsub = await provider
            .subscribeToExternalNotifications('dummy', (msg: ServiceNotification<{ foo: string }>) => {

                unsub()
                resolve(msg)

            })

            provider.notify('dummy', { foo: 'bar' })

        })

        expect(result).not.undefined
        expect(result.type).eq('dummy')
        expect(result.internal).eq(false)
        expect(result.data).not.undefined
        expect(result.data.foo).eq('bar')

    })

    
})