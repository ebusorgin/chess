import { Injectable, OnApplicationBootstrap } from "@nestjs/common";
import { Grafana } from "../../types/model/vendor/grafana/GrafanaDashboard.model";
import axios from "axios";

const API_URL = process.env.GRAFANA_API_URL
const username = process.env.GRAFANA_API_USERNAME!
const password = process.env.GRAFANA_API_PASSWORD!

const DEFAULT_REQUEST_OPTIONS = {
    headers: {
        "Content-Type": 'application/json',
    },
    auth: { username, password }
}

@Injectable()
export class GrafanaAPIProvider implements OnApplicationBootstrap {

    constructor(){}

    async onApplicationBootstrap() {
        
    }

    private async post<ResponseType = any>(path: string, data: Object) {

        return await axios.post(API_URL+path, data, DEFAULT_REQUEST_OPTIONS)

    }

    private async delete<ResponseType = any>(path: string) {

        return await axios.delete(API_URL+path, DEFAULT_REQUEST_OPTIONS)

    }

    async createDashboard(dashboard: Grafana.Dashboard) {

        return await this.post('/api/dashboards/db', { dashboard, overwrite: true })

    }

    async deleteDashboard(uid: string) {

        return await this.delete(`/api/dashboards/uid/${uid}`)

    }

}