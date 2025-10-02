import dotenv from 'dotenv'
dotenv.config()
import { startPurchaseWebhookReceiver } from '../bootstrap/PurchaseEventsReceier.bootstrap'

startPurchaseWebhookReceiver()