
const trx = (process.argv.find(a => a.match('trx=')) || 'trx=')
    .replace('trx=', '')
    .replace(/'/g, ''),
    url = (process.argv.find(a => a.match('url=')) || 'url=')
    .replace('url=', '')
    .replace(/'/g, ''),
    auth = (process.argv.find(a => a.match('auth=')) || 'auth=')
    .replace('auth=', '')
    .replace(/'/g, '')

if(!trx) throw new Error('Must use trx=[transaction_id] parameter to push transaction')
if(!url) throw new Error('Must use url=[url] parameter to push transaction')
if(!auth) throw new Error('Must use auth=[auth] parameter to push transaction')

const axios = require('axios')

axios.post(url, { event: JSON.parse(trx) }, { headers: { Authorization: `Basic ${auth}` } })
    .then(res => console.log(res.data))
    .catch(ex => console.error(ex))
    .finally(() => {
        console.log('Done!')
        process.exit(0)
    })