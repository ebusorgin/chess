import WS, { WebSocket } from "ws"
import { createJWTAuthToken } from "../../../src/providers/guards/JWTAuth.provider"

export const connectWebSocketClient = async (initCallback?: (client: WebSocket) => void | Promise<void>) => {

    const client = new WebSocket(`ws://${
        process.env.API_WS_EXTERNAL_HOST
    }:${
        process.env.API_SERVER_WS_PORT
    }${
        process.env.API_WS_PATH
    }`)
    await new Promise<void>((resolve) => {
        client.onopen = async () => {
            if(initCallback) await initCallback(client)
            resolve()
        }
    })
    return client

}

export const sendWSAuthRequest = (userId: number) =>  (client: WebSocket) =>
    client.send(JSON.stringify({ type: 'auth', token: createJWTAuthToken(userId.toString() )}))

export const consumeWebSocketMessages = async<MessageType extends {[key: string]: any}>(
    client: WebSocket,
    timeout: number = 500
) => {

    return await new Promise<MessageType[]>((resolve) => {

        const messages : MessageType[] = []

        const cancel = () => {
            client.removeListener('message', listener)
            resolve(messages)
        }

        const listener : (event: WS.MessageEvent) => void = (event) => {
            messages.push(JSON.parse(event.data.toString()))
            clearTimeout(finalizer)
            finalizer = setTimeout(cancel, 20)
        }
            
        let finalizer = setTimeout(cancel, timeout)

        client.addEventListener('message', listener)

    })

}