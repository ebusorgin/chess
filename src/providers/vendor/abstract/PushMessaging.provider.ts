

export class PushMessagingProvider {

    async sendTextNotification(token: string, title: string, body: string) {

        // should be implemented by derived class
    }

    async sendBatchTextNotification(tokens: string[], title: string, body: string) {

        // should be implemented by derived class
        
    }

    async sendDataNotification<DataType extends {[key: string]: any} = {[key: string]: any}>(token: string, data: DataType) {
        
        // should be implemented by derived class

    }

    async sendBatchDataNotification<DataType extends {[key: string]: any} = {[key: string]: any}>(tokens: string[], data: DataType) {
        
        // should be implemented by derived class

    }

}