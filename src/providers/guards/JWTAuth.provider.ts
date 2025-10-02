import { UseGuards, CanActivate, ExecutionContext, Injectable, HttpException, HttpStatus } from "@nestjs/common";
import { Request } from "express";
import { verify, sign } from 'jsonwebtoken';
import { IncomingMessage } from "http";
import { ApiSecurity, ApiResponse, ApiProperty, ApiBearerAuth } from "@nestjs/swagger";
import { AuthRouteParams, JWTAuthData, JWTAuthError } from "../../types/auth/JWTAuth.types";

const secret = process.env.JWT_AUTH_SECRET;

const VERIFY_EXPIRY = false

if(!secret) throw new Error('JWT_AUTH_SECRET var not present in env');

class JWTNonStrictHandler implements CanActivate {

    canActivate(context: ExecutionContext){

        let request : Request<AuthRouteParams> = context.switchToHttp().getRequest();

        request.params.strictAuth = false;

        return true;

    }

}

class JWTAuthException extends HttpException {

    constructor(error: JWTAuthError){
        super({
            success: false, error
        }, HttpStatus.UNAUTHORIZED)
    }

}

class JWTAuthErrorResponse {

    @ApiProperty({
        type: Boolean,
        default: false
    })
    success!: false;

    @ApiProperty({
        type: String,
    })
    error!: JWTAuthError;

}

export const processJwtAuthPipeline = (
    im: IncomingMessage,
    strict: boolean = true
) => {

    // since websocket only allows modification of Sec-Websocket-Protocol, we should pass auth token through it
    let auth = im.headers["sec-websocket-protocol"] || im.headers.authorization;

    if(!auth) {
        if(!strict) return null;
        else throw new JWTAuthException('ERR_MISSING_AUTH_METHOD')
    }
    auth = auth!;

    let 
        match = auth.match(
                /^((?<method>Basic|Bearer)(\s|\,)+)?(?<token>.*)$/
            ),
        { method, token }
        = match ? match.groups! 
        : { method: undefined, token: undefined };

    if(!method && !im.headers["sec-websocket-protocol"]) {
        if(!strict) return null;
        else throw new JWTAuthException('ERR_MISSING_AUTH_METHOD')
    }
    method = method!;

    if(!token) {
        if(!strict) return null;
        else throw new JWTAuthException('ERR_MISSING_AUTH_TOKEN')
    }
    token = token!;

    let data: JWTAuthData;

    try {
        
        data = verify(token, secret) as JWTAuthData;

        if(VERIFY_EXPIRY && data.expiresAt <= new Date().getTime()) throw new JWTAuthException('ERR_JWT_TOKEN_EXPIRED')

        return data;

    } catch(ex) {

        // console.warn('Corrupt message detected at token', token, ' - ', (ex as Error).toString())
        if(!strict) return null;
        else if (ex instanceof JWTAuthException) throw ex
        else throw new JWTAuthException('ERR_CHECKSUM_CORRUPT')

    }

}

@Injectable()
export class JWTAuth implements CanActivate {

    async canActivate(context: ExecutionContext){

        let inc : IncomingMessage = context.getArgs()[0],
            request : Request<AuthRouteParams> 
                = context.switchToHttp().getRequest()

        let data = processJwtAuthPipeline(inc, request.params.strictAuth)

        if(data) {
            request.params.authData = data
            return true
        } else return request.params.strictAuth === false   

    }

}

export const createJWTAuthToken = (userId: string, expiresIn = 86_400_000) => {

    let iat = new Date().getTime(), 
        data : JWTAuthData = {
            userId,
            expiresAt: iat + expiresIn,
            iat
        }

    return sign(data, secret);

}

export const UseJWT
= (strict: boolean = true) : MethodDecorator => 
<T>(target: Object, propertyKey: string | symbol, descriptor: TypedPropertyDescriptor<T>) => {
    strict ? 
        UseGuards(JWTAuth)(target, propertyKey, descriptor) : 
        UseGuards(JWTNonStrictHandler, JWTAuth)(target, propertyKey, descriptor);
    ApiSecurity('JWT', strict ? ['Optional'] : ['Required'])(target, propertyKey, descriptor);
    ApiBearerAuth()(target, propertyKey, descriptor);
    ApiResponse({
        status: HttpStatus.UNAUTHORIZED,
        type: JWTAuthErrorResponse,
        description: 'JWT Authentication failed or a user has been blocked'
    })(target, propertyKey, descriptor);
}
