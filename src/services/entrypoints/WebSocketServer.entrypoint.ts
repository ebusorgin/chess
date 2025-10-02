import dotenv from 'dotenv'
dotenv.config()
import { startWebSocketServer } from "../bootstrap/WebSockerServer.bootstrap";

startWebSocketServer()