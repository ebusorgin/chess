import { check, sleep } from 'k6';
import ws from 'k6/ws';
import crypto from "k6/crypto";
import encoding from "k6/encoding";

const wsHost = __ENV.WS_HOST || 'ws://localhost:4184/ws';
const secret = __ENV.JWT_AUTH_SECRET || 'test';

function generateToken(vuId) {

    const payload = {
        userId: `${vuId}`,
        expiresAt: Date.now() + 86400,
    };

    let token = encode(payload, secret);
  
    return token;
}

const algToHash = {
    HS256: "sha256",
    HS384: "sha384",
    HS512: "sha512"
};

function sign(data, hashAlg, secret) {
    let hasher = crypto.createHMAC(hashAlg, secret);
    hasher.update(data);
    return hasher.digest("base64").replace(/\//g, "_").replace(/\+/g, "-").replace(/=/g, "");
}

function encode(payload, secret, algorithm) {
    algorithm = algorithm || "HS256";
    let header = encoding.b64encode(JSON.stringify({ typ: "JWT", alg: algorithm }), "rawurl");
    payload = encoding.b64encode(JSON.stringify(payload), "rawurl");
    let sig = sign(header + "." + payload, algToHash[algorithm], secret);
    return [header, payload, sig].join(".");
}

function websocketFlow(token, callback) {

    let callbackFinished = false, wsFinished = false, wsError = false

    ws.connect(wsHost, {}, (socket) => {

        socket.on('message', (msg) => {

            const data = JSON.parse(msg);

            if(
                data.type == 'hello' ||
                data.type == 'auth_error' ||
                data.type == 'bad_request'
            ) {

                wsFinished = data.type == 'hello'
                wsError = data.type == 'auth_error' || data.type == 'bad_request'

                if(wsError) console.log(data, token)
                clearTimeout(responseTimeout)
                socket.close()

            }

        })

        let responseTimeout = setTimeout(() => {
            if(!wsFinished && !wsError) socket.close()
        }, 1000)

        socket.send(JSON.stringify({ type: 'auth', token }))

    })
    callback(token)
    callbackFinished = true

    while((!wsFinished && !wsError) || !callbackFinished) {
        sleep(0.1)
    }

    check(null, {
        'Websocket "hello" received': () => wsFinished == true,
        'Websocket auth succeeded': () => !wsError
    })

}

export const options = {

    duration: '1m',
    userAgent: `x-chess-android/1.0 (Build ${
        __ENV.MIN_SUPPORTED_BUILD_ANDROID || '1000'
        }; Pixel 9 Pro; Android 15) WiFi`

}

export default function(){

    const token = generateToken(__VU);
    websocketFlow(token, function(token){})

}