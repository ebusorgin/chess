import { Controller, Get, HttpStatus, Post, Put, Req, Res } from "@nestjs/common";
import { ApiExcludeEndpoint } from "@nestjs/swagger";
import { Request, Response } from "express";
import { RevenueCatTypes } from "../../types/model/vendor/revenuecat/RevenueCatTypes.model";
import { AWSS3BucketAccessProvider } from "../../providers/vendor/AWS.S3Bucket.provider";
import { RevenueCatReceiptsProvider } from "../../providers/vendor/RevenueCatReceipts.provider";
import { randomUUID } from "crypto";
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider";

const LOG_BUCKET = process.env.PURCHASE_BROKER_WEBHOOK_LOG_BUCKET || 'x-chess-transactions'

@Controller('rcwh')
export class PurchaseBrokerWebhooksController {

    constructor(
        private log_store: AWSS3BucketAccessProvider,
        private broker: RevenueCatReceiptsProvider,
        private notifier: ServiceNotificationsProvider
    ){}

    @Post()
    @Get()
    @Put()
    @ApiExcludeEndpoint()
    async receivePurchaseWebhook(
        @Req() request: Request,
        @Res() response: Response
    ){

        const auth = request.headers['authorization']

        if(auth != 'Basic '+process.env.PURCHASE_BROKER_WEBHOOK_CREDENTIALS)
            return response.status(HttpStatus.FORBIDDEN).json({ error: 'AUTH_INVALID', auth })

        const { event } : { event: RevenueCatTypes.IPurchaseWebhookEvent } = 
            typeof(request.body) == 'string' ? JSON.parse(request.body) : request.body,
            sEvent = JSON.stringify(event, null, 2)

        console.log(sEvent)

        try {

            await this.broker.processTransactionEvent(event)

            const trxId = event.id || event.uuid || randomUUID()

            try {

                await this.log_store.upload(LOG_BUCKET, trxId, 'application/json', Buffer.from(sEvent))
            
            } catch(ex) {

                this.notifier.notify('response_error', {
                    text: `Failed to upload webhook log for transaction ${trxId}: \n`+
                        '```'+
                        (ex as Error).stack
                        +'\n```',
                })

            }

            return response.status(HttpStatus.OK).json({ success: true })

        } catch(ex) {

            //...

            return response.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .json({ success: false, error: (ex as Error).message })

        }

    }

}