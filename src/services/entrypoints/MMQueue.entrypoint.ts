import dotenv from 'dotenv'
dotenv.config()
import { startMMQueueCoordinator } from '../bootstrap/MMQueueCoordinator.bootstrap'

startMMQueueCoordinator()