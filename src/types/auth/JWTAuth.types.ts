
export type JWTAuthError = 
| 'ERR_MISSING_AUTH_METHOD'
| 'ERR_MISSING_AUTH_TOKEN'
| 'ERR_CHECKSUM_CORRUPT'
| 'ERR_USER_NOT_FOUND'
| 'ERR_JWT_TOKEN_EXPIRED'

export interface JWTAuthData {

    userId: string;
    expiresAt: number; //expires at
    iat: number; //issued at

}

export interface AuthRouteParams {
    [key: string]: unknown;
    strictAuth: boolean;
    authData: JWTAuthData;
    error?: JWTAuthError;
}