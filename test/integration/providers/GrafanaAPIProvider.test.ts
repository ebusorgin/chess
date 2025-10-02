import 'mocha'
import { GrafanaAPIProvider } from '../../../src/providers/vendor/GrafanaAPI.provider'
import { Grafana } from '../../../src/types/model/vendor/grafana/GrafanaDashboard.model'

describe('GrafanaAPIProvider integration tests', () => {

    const provider = new GrafanaAPIProvider()

    it('Create dashboard: should succeed', async function(){

        await provider.createDashboard(
            new Grafana.Dashboard('metrics')
                .setTitle('Metrics')
        )

    })

    it('Delete dashboard: should succeed', async function(){

        await provider.deleteDashboard('metrics')

    })

})