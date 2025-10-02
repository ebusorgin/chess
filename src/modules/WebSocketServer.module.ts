import ws from 'ws'
import express from 'express'
import http, {IncomingMessage} from 'http'
import { validateUserAgent } from '../providers/interceptors/DeviceFingerprint.interceptor';

export class WebSocketServer {

    private _server!: express.Application;
    private _http!: http.Server;
    private _wss!: ws.WebSocketServer;
    private _port: number;

    public get wsServer() { return this._wss }

    constructor(path: string, port: number){
        this._server = express()
        this._http = http.createServer({}, this._server)
        this._wss = new ws.WebSocketServer({

            server: this._http,
            path,
            perMessageDeflate: false,
            verifyClient: (info, done) => this.verifyClient(info, done),
        })
        this._port = port
    }

    private verifyClient(info: { req: IncomingMessage }, done: (res: boolean, code?: number, message?: string) => void): void {

        if(!+process.env.API_SERVER_ENFORCE_USERAGENT_VALIDATION!)
            return done(true);

        const userAgent: string = info.req.headers['user-agent'] || '';

        const validationResult: { success: boolean; status?: number; error?: string } = validateUserAgent(userAgent);
        if (!validationResult.success) {
            return done(false, validationResult.status, validationResult.error);
        }

        done(true);
    }
    init() {

        this._http.listen(this._port)

    }

    close(){
        this._http.close()
        this._wss.close()
    }

}