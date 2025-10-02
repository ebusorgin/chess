import { IDistributedAPILogEntry, IDistributedWSLogEntry } from "../../types/model/Logging.model";


export const formatApiLogMessage = (msg: IDistributedAPILogEntry): string => {

    return `USER ${
            msg.userId
        } REPLICA ${
            msg.replica
        } TIME ${
            new Date(msg.timestamp).toUTCString()
        } REQUEST ${
            msg.request.method
        } ${
            msg.request.path
        } ${
            JSON.stringify(msg.request.data)
        } RESPONSE ${
            msg.error
        } ${msg.time}ms`

}

export const formatWsLogMessage = (msg: IDistributedWSLogEntry): string => {

    const content = typeof msg.message === 'object' ? JSON.stringify(msg.message) : msg.message

    return `${new Date(msg.timestamp).toUTCString()} <${msg.connectionId}> ${msg.type}: ${content || ''}`

}