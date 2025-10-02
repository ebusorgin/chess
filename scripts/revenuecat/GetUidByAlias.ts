import { RevenueCatReceiptsProvider } from "../../src/providers/vendor/RevenueCatReceipts.provider";


const provider = new RevenueCatReceiptsProvider()

const alias = (process.argv.find(a => a.match('alias=')) || 'alias=').replace('alias=', '')

if(!alias || alias == '') throw new Error('Must use alias=[alias] parameter to obtain subscriber data')

;(async () => {

    await provider.onApplicationBootstrap(false)

    try {

        const user = await provider.getSubscriberByAlias(alias)

        console.log(user)

    } catch(ex) {
    
        console.error(ex)
    
    } finally {
        
        await provider.onApplicationShutdown()
        process.exit(0)
    
    }

})();