import dotenv from 'dotenv'
dotenv.config()
import { startAPIServer } from "../bootstrap/APIServer.bootstrap";

startAPIServer(true)