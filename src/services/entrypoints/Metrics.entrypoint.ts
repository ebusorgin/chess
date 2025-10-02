import dotenv from 'dotenv'
dotenv.config()
import { startMetricsCollector } from '../bootstrap/MetricsCollector.bootstrap'

startMetricsCollector()