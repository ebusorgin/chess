import async_hooks from 'async_hooks'

/*
PROMISE: Represents the creation and handling of JavaScript promises.
Timeout/Immediate: Refers to setTimeout and setImmediate operations.
TickObject: Represents operations scheduled for the next tick (process.nextTick).
TCPWRAP: Represents network socket (TCP) connections.
HTTPPARSER: Refers to HTTP operations (request/response handling).
FSREQCALLBACK: Represents asynchronous file system operations (e.g., fs.readFile).
DNSCHANNEL: Refers to DNS resolution requests.
TIMERWRAP: Represents timers created using setTimeout and setInterval.
*/
type AsyncOpType =
| 'PROMISE'
| 'Timeout' | 'Immediate'
| 'TickObject'
| 'TCPWRAP'
| 'HTTPPARSER'
| 'FSREQCALLBACK'
| 'DNSCHANNEL'
| 'TIMERWRAP'

let trace : {[key in AsyncOpType]?: number} = {}

const asyncHook = async_hooks.createHook({
    init(asyncId, type, triggerAsyncId, resource) {
        trace[type] ? trace[type]++ : trace[type] = 1
        //console.log({ asyncId, type, triggerAsyncId, resource })
    },
    before(){},
    after(){},
    destroy(){}
});

export const runMicrotaskTracing = () => {

    trace = {};
    asyncHook.enable()

}

export const breakMicrotaskTracing = () => {

    asyncHook.disable()
    return trace

}

export const showMicrotaskTraceReport = (trace: {[key in AsyncOpType]?: number}) => {
    return Object.keys(trace).map(key => `${key}: ${trace[key]}`).join('\n')+'\n'
}