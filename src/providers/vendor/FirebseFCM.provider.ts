import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import * as admin from 'firebase-admin'
import { readFileSync } from 'fs';
import { PushMessagingProvider } from './abstract/PushMessaging.provider';
import { ExternalNotificationTokenValidationError } from '../../types/errors/ExternalNotifications.errors';

const FIREBASE_CERT_DIR = (process.env.FIREBASE_CERT_DIR || '').replace('$PWD', process.cwd());

@Injectable()
export class FirebaseFCMProvider
extends PushMessagingProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private app?: admin.app.App

    onApplicationBootstrap() {
        
        if(!FIREBASE_CERT_DIR) {
            throw new Error('Firebase SDK certificate not provided: FIREBASE_CERT_DIR env var not defined')
        }

        const credential = admin.credential.cert(JSON.parse(readFileSync(FIREBASE_CERT_DIR+'firebase.json').toString()))

        this.app = admin.initializeApp({ credential }, 'xch-firebase-fcm')
    }

    async onApplicationShutdown(signal?: string) {
        if(this.app) this.app.delete()
        //...
    }

    async sendTextNotification(token: string, title: string, body: string) {

        if(!this.app) {
            throw new Error('Firebase SDK not initialized')
        }

        const message = {
            notification: { title, body },
            token
        }

        try {

            await this.app.messaging().send(message)

        } catch(ex) {

            throw new ExternalNotificationTokenValidationError((ex as Error).message, [token])

        }

    }

    async sendDataNotification<DataType extends {[key: string]: any} = {[key: string]: any}>(token: string, data: DataType) {

        if(!this.app) {
            throw new Error('Firebase SDK not initialized')
        }

        const message = {
            data,
            token
        }

        try {

            await this.app.messaging().send(message)

        } catch(ex) {

            throw new ExternalNotificationTokenValidationError((ex as Error).message, [token])

        }
        
    }

    async sendBatchTextNotification(tokens: string[], title: string, body: string) {

        if(!this.app) {
            throw new Error('Firebase SDK not initialized')
        }

        const message = {
            notification: { title, body },
            tokens
        }

        const response = await this.app.messaging().sendEachForMulticast(message)

        const revokedTokens : string[] = []

        response.responses.forEach((sendResponse, index) => {
            if (!sendResponse.success) {
                if (sendResponse.error!.code === 'messaging/registration-token-not-registered') {
                    revokedTokens.push(tokens[index])
                }
            }
        });

        if(revokedTokens.length > 0) {
            throw new ExternalNotificationTokenValidationError('Some tokens are invalid', revokedTokens)
        }
    
    }

    async sendBatchDataNotification<DataType extends {[key: string]: any} = {[key: string]: any}>(tokens: string[], data: DataType) {
        
        if(!this.app) {
            throw new Error('Firebase SDK not initialized')
        }

        const message = {
            data,
            tokens
        }

        const response = await this.app.messaging().sendEachForMulticast(message)

        const revokedTokens : string[] = []

        response.responses.forEach((sendResponse, index) => {
            if (!sendResponse.success) {
                if (sendResponse.error!.code === 'messaging/registration-token-not-registered') {
                    revokedTokens.push(tokens[index])
                }
            }
        });

        if(revokedTokens.length > 0) {
            throw new ExternalNotificationTokenValidationError('Some tokens are invalid', revokedTokens)
        }

    }

}