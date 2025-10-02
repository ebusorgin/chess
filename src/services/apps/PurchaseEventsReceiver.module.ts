import { Module } from "@nestjs/common";
import { PurchaseBrokerWebhooksController } from "../../controllers/webhooks/PurchaseBroker.webhook";
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider";
import { AWSS3BucketAccessProvider } from "../../providers/vendor/AWS.S3Bucket.provider";
import { RevenueCatReceiptsProvider } from "../../providers/vendor/RevenueCatReceipts.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";

@Module({
    providers: [
        ServiceConfigurationProvider,
        ServiceNotificationsProvider,
        AWSS3BucketAccessProvider,
        RevenueCatReceiptsProvider,
    ],
    controllers: [
        PurchaseBrokerWebhooksController,
    ]
})
export class PurchaseEventsReceiverModule {}