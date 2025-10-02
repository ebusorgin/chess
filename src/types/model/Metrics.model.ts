

export interface IMetricsPeriodic {

    type: string
    subject: string
    value: number
    period: number

}

export type AppMetricsHitMessage = [
    type: string,
    subject: string,
    action: 'set' | 'add' | 'min' | 'max' | 'avg',
    value: number,
    period: number
]