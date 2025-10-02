import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import * as admin from 'firebase-admin'
import axios from 'axios'
import { readFileSync } from "fs";
import { UsersFactory } from "../factory/Users.factory";
import { ProfilesFactory } from "../factory/Profiles.factory";
import { ExternalUserAuthFactory } from "../factory/ExternalAuth.factory";
import { ExternalAuthTokenInvalidError, ExternalAuthVerificationError } from "../../types/errors/Auth.errors";
import { AccessBlockedError, AccessDeniedError } from "../../types/errors/Access.errors";
import { ServiceMessaging } from "../../modules/events/mq/ServiceMessaging.module";
import { DbExternalAuthUser } from "../../model/db/ExternalAuthUser.dbmodel";
import { DecodedIdToken } from "firebase-admin/lib/auth/token-verifier";
import { UserRestrictionsProvider } from "../UserRestrictions.provider";

const FIREBASE_CERT_DIR = (process.env.FIREBASE_CERT_DIR || '').replace('$PWD', process.cwd());

const FIREBASE_SELF_MANAGED_LINKING = true

const EMAIL_DOMAIN_BLACKLIST = [
    'privaterelay.appleid.com'
]

@Injectable()
export class FirebaseAuthProvider 
implements OnApplicationBootstrap, OnApplicationShutdown {

    private app?: admin.app.App

    private users: UsersFactory
    private profiles: ProfilesFactory
    private ext: ExternalUserAuthFactory
    private mq: ServiceMessaging
    private userdel_unsub?: () => void

    constructor(
        private restrictions?: UserRestrictionsProvider
    ){
        this.users = new UsersFactory()
        this.profiles = new ProfilesFactory()
        this.ext = new ExternalUserAuthFactory()
        this.mq = new ServiceMessaging()
    }

    async onApplicationBootstrap() {
        
        await this.users.init()
        await this.profiles.init()
        await this.ext.init()

        this.userdel_unsub = await this.mq.subscribeToQueue('user_deleted', async (msg: { userId: number }) => {
            await this.deleteUserUID(msg.userId)
        }, 'user_deleted_dlq')

        if(!FIREBASE_CERT_DIR) {
            console.warn('Firebase SDK certificate not provided: FIREBASE_CERT_DIR env var not defined')
            return;
        }

        this.appInit()

    }

    private appInit() {

        const credential = admin.credential.cert(JSON.parse(readFileSync(FIREBASE_CERT_DIR+'firebase.json').toString()))

        this.app = admin.initializeApp({ credential }, 'xch-firebase-auth')

    }

    async onApplicationShutdown(signal?: string) {
        if(this.userdel_unsub) this.userdel_unsub()
        await this.users.destroy()
        await this.profiles.destroy()
        await this.ext.destroy()
        if(this.app) this.app.delete()
    }

    private filterBlacklistedDomainEmail(email: string | undefined): string | undefined {

        return email
            ? EMAIL_DOMAIN_BLACKLIST.find(bl => email.match(bl)) ? undefined : email
            : email

    }

    private extractEmailsFromDecodedToken(decoded: DecodedIdToken) {

        if(decoded.email) return decoded.email
        if(decoded.firebase.identities.email) {
            const valid_email = (decoded.firebase.identities.email as string[]).find(
                e => e.indexOf('@') > 0
            )
            if(valid_email) return valid_email
        }

    }

    private async createNewLinkFromDecodedToken(decoded: DecodedIdToken) {

        const user = await this.users.createUser()

        let displayName : string | undefined = decoded.name ? decoded.name.trim() : undefined

        if(displayName) {

            try {
                await this.profiles.checkDisplayNameUnique(displayName, user.id)
            } catch(ex) {
                displayName = this.profiles.getRandomDisplayName()
            }

        } else displayName = this.profiles.getRandomDisplayName()

        await this.profiles.createProfile({
            ...this.profiles.getProfileDefaults(user.id),
            userId: user.id, displayName
        })

        let provider = decoded.firebase.sign_in_provider

        if(provider == 'password')
            provider = 'email'

        const email = this.filterBlacklistedDomainEmail(this.extractEmailsFromDecodedToken(decoded)) || ''

        const link = await this.ext.createLink(
            user.id, decoded.uid,
            'firebase',
            provider,
            email
        )

        return link

    }

    private async checkRestrictedUid(uid: string) {

        if(!this.restrictions) return

        const restricted_uid = await this.restrictions.hasRestriction('ext_uid', uid, 'ban')

        if(restricted_uid) {

            throw new AccessBlockedError('User has been banned')

        }

    }

    private async checkRestrictedInternalUserId(userId: number) {

        if(!this.restrictions) return

        const restricted_userid = await this.restrictions.hasRestriction('user_id', userId.toString(), 'ban')

        if(restricted_userid) {

            throw new AccessBlockedError('User has been banned')

        }
        
    }

    async authenticateWithToken(token: string) {

        let decoded = await this.verifyIdToken(token),
            email = this.filterBlacklistedDomainEmail(this.extractEmailsFromDecodedToken(decoded)),
            email_verified = decoded.email_verified || false,
            link: DbExternalAuthUser | null = null

        await this.checkRestrictedUid(decoded.uid)

        if(email && FIREBASE_SELF_MANAGED_LINKING) {

            // get account link for any provider except email+pass
            link = await this.ext.getByEmail(email, ['email'])

            // if email is not verified, but account is linked to another login provider
            if(!email_verified && link) {

                // check if first appearance of email link has been created using password provider
                const email_link = await this.ext.getByUid(decoded.uid, 'firebase', ['email'])
                // if not, throw an error (security)
                if(!email_link)
                    throw new ExternalAuthVerificationError('Email verification required')

            }

            if(link) {

                const profile = await this.profiles.getUserProfile(link.userId)
                if(profile.hidden) throw new AccessDeniedError('Profile has been deleted')
                return link.userId

            }

        }

        link = await this.ext.getByUid(decoded.uid, 'firebase')

        if(!link) {

            // try to obtain external email for non-existing link if not already provided in token
            if(!email) {
                let external_email = await this.getFirebaseUserEmailByUid(decoded.uid)
                if(external_email && this.filterBlacklistedDomainEmail(external_email))
                    email = external_email
            }

            if(email) {

                // if there is no other login provider link present, but email exists, 
                // check if there is an another existing link for provided email first (email aliasing)
                link = await this.ext.getByEmail(email)
                if(link) return link.userId
            
            }

            // otherwise, create a new link that inherits email from token
            link = await this.createNewLinkFromDecodedToken(decoded)

        } else {

            const profile = await this.profiles.getUserProfile(link.userId)
            if(profile.hidden) throw new AccessDeniedError('Profile has been deleted')
            if(link.email == '') {
                
                if(!email) {
                    let external_email = await this.getFirebaseUserEmailByUid(decoded.uid)
                    if(external_email && this.filterBlacklistedDomainEmail(external_email))
                        email = external_email
                }

                await this.ext.updateLinkEmail(link.userId, email || 'none')
            }
        
        }

        await this.checkRestrictedInternalUserId(link.userId)

        return link.userId

    }

    async verifyIdToken(token: string) {

        if(!this.app) throw new Error('Firebase project has not been set up properly yet')

        try {

            const decoded = await this.app.auth().verifyIdToken(token)

            return decoded

        } catch(ex) {

            throw new ExternalAuthTokenInvalidError((ex as Error).message)
        
        }

    }

    private async requestIdTokenFromCustom(customToken: string) {

        if(!process.env.FIREBASE_API_KEY)
            throw new Error('FIREBASE_API_KEY env var not defined')

        const response = await axios.post(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${
                process.env.FIREBASE_API_KEY
            }`, {
                token: customToken,
                returnSecureToken: true
            }, { validateStatus: () => true }),
            { idToken } = response.data as { idToken: string }

        if(!idToken) throw new Error('Identity toolkit API error: '+response.data.error || JSON.stringify(response.data))

        return idToken

    }

    /**
     * Test use only: Generate a custom ID token for a user UID
     * @param uid 
     * @returns 
     */
    async generateCustomIdToken(uid: string){

        if(!this.app) throw new Error('Cannot generate custom ID tokens before Frebase app initializes')

        const customToken = await this.app.auth().createCustomToken(uid)

        const tokenIdResponse = await this.requestIdTokenFromCustom(customToken)

        return tokenIdResponse

    }

    async deleteUserUID(userId: number) {
            
        if(!this.app) throw new Error('Firebase project has not been set up properly yet')

        const link = await this.ext.getByUserId(userId, 'firebase')

        if(!link) return

        const { uid } = link

        return await Promise.all([
            this.app.auth().deleteUser(uid),
            this.ext.removeLink({ userId }, 'firebase')
        ])

    }

    async getFirebaseUser(userId: number) {

        if(!this.app) throw new Error('Firebase project has not been set up properly yet')

        const link = await this.ext.getByUserId(userId, 'firebase')

        if(!link) return null

        try {

            return await this.app.auth().getUser(link.uid)

        } catch(ex) {

            if((ex as Error & { code: string }).code === 'auth/user-not-found') return null
            else throw ex

        }

    }

    /**
     * Test use only: update user email by user UID
     * @param uid 
     * @returns 
     */
    async updateFirebaseUserEmail(uid: string, email: string) {

        if(!this.app) throw new Error('Firebase project has not been set up properly yet')

        try {

            const user = await this.app.auth().updateUser(uid, { email })

            return user.email || null

        } catch(ex) {

            if((ex as Error & { code: string }).code === 'auth/user-not-found') return null
            else throw ex

        }

    }

    async getFirebaseUserByUid(uid: string) {

        if(!this.app) throw new Error('Firebase project has not been set up properly yet')

        try {

            const user = await this.app.auth().getUser(uid)

            return user

        } catch(ex) {

            if((ex as Error & { code: string }).code === 'auth/user-not-found') return null
            else throw ex

        }

    }

    async getFirebaseUserEmailByUid(uid: string) {

        const user = await this.getFirebaseUserByUid(uid)

        if(!user) return undefined

        let email = user.email || undefined

        if(!email) {

            email = (user.providerData.find(p => p.email) || { email: undefined }).email
            
        }

        return email

    }

}