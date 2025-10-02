

export type PaywallAccessPermission = { limited: boolean, retryIn?: number }

export type PaywallAccessHandler = (userId: string) => Promise<PaywallAccessPermission>

export type PaywallAccessHandlersRegistry = {
    [name: string]: { requiredProducts: RegExp, handler: PaywallAccessHandler }
}

export class PaywallPermissionError extends Error {

    constructor(
        message: string,
        public retryIn: number
    ){
        super(message)
    }

}