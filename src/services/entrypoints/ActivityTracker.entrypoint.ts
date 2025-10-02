import dotenv from 'dotenv'
dotenv.config()
import { startActivityTrackingService } from '../bootstrap/ActivityTracker.bootstrap'

startActivityTrackingService()