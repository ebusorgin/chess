import dotenv from 'dotenv'
dotenv.config()
import { startNotifierService } from '../bootstrap/Notifier.bootstrap'

startNotifierService()