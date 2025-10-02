import dotenv from "dotenv";
dotenv.config();
import { startAppNotificationScheduler } from "../bootstrap/NotificationScheduler.bootstrap";


startAppNotificationScheduler()