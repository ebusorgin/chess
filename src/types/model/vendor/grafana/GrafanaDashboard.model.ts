
export namespace Grafana {

    export interface IDashboard {

        id: null,
        uid: string,
        title: string,
        tags: string[],
        style: 'light' | 'dark',
        timezone: 'browser' | 'utc',
        editable: boolean,
        graphTooltip: number, // 0 for no shared crosshair or tooltip (default), 1 for shared crosshair, 2 for shared crosshair AND shared tooltip
        panels: IPanel[],
        time: {
            from: string, //now-6h
            to: string //now
        },
        timepicker: ITimepicker,
        templating: ITemplating,
        annotations: {
            list: unknown[]
        },
        refresh: string, //5s
        schemaVersion: number,
        version: number,
        links: unknown[]
    
    }
    
    export interface IPanel {
        type: 'text' /* | ? */,
        title: string,
        gridPos: {
            x: number,
            y: number
            w: number
            h: number
        },
        id: number,
        mode: 'markdown' /* | ? */,
        content: string
    }
    
    export interface ITimepicker {
        collapse?: boolean,
        enable?: boolean,
        notice?: boolean,
        now?: boolean,
        hidden?: boolean,
        nowDelay?: string,
        refresh_intervals: string[],
        status?: 'Stable', // "Stable"
        type?: 'timepicker'
    }
    
    export interface ITemplateOptions {
        selected: boolean,
        text: string,
        value: string
    }
    
    export interface ITemplateItem {
        allFormat: string // "wildcard",
        current: {
            tags: string[],
            text: string,
            value: string
        },
        datasource: null, //?
        includeAll: boolean,
        name: string,
        options: ITemplateOptions[],
        query: string //"tag_values(cpu.utilization.average,env)",
        refresh: boolean,
        regex?: string,
        type: 'query' // ?
    }
    
    export interface ITemplating {
        enable?: boolean,
        list: ITemplateItem[]
    }

    export class Dashboard implements IDashboard {

        id = null
        uid = ''
        title = ''
        tags = []
        style : 'light' | 'dark' = 'light'
        timezone: 'browser' | 'utc' = 'utc'
        editable = false
        panels = []
        graphTooltip = 2
        time = {
            from: 'now-6h',
            to: 'now'
        }
        timepicker : ITimepicker = {
            refresh_intervals: ['5s']
        }
        templating: ITemplating = {
            list: []
        }
        annotations: { list: unknown[] } = { list: [] }
        refresh = '5s'
        schemaVersion = 17
        version = 0
        links = []
        
        constructor(
            uid: string
        ) {
            this.uid = uid
        }

        setTitle(title: string) {
            this.title = title
            return this
        }

    }

}