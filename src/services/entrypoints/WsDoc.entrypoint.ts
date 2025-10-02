import dotenv from 'dotenv'
dotenv.config()
import { startWsDocServer } from '../bootstrap/WsDoc.bootstrap'

startWsDocServer()