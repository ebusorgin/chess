import { performance, PerformanceObserver, createHistogram, RecordableHistogram } from 'perf_hooks';

const markStart = (idx: number = -1) => performance.mark(
    'perf-start-'+idx
)
const markEnd = (idx: number = -1) => performance.mark(
    'perf-end-'+idx
)
const measure = (idx: number = -1) => performance.measure(
    'perf-'+idx, 
    'perf-start-'+idx, 
    'perf-end-'+idx
)

const createMeasureContext = () => {

    performance.clearMarks()

    const histogram = createHistogram()

    const observer = new PerformanceObserver((items) => {
        items.getEntries().forEach(() => {
            histogram.recordDelta()
        })
    })
      
    observer.observe({ entryTypes: ["measure"] })

    return { markStart, markEnd, measure, histogram }

}

export const showMeasureContextReport = (histogram: RecordableHistogram) => {

    return {
        //...histogram,
        min: (histogram.min / 1000)+' ms',
        max: (histogram.max / 1000)+' ms',
        mean: (histogram.mean / 1000)+' ms',
        stddev: (histogram.stddev / 1000)+' ms',
    }

}

export const execSimultaneous = async (name: string, callback: (idx: number) => unknown, times: number) => {

    const { markStart, markEnd, measure, histogram } = createMeasureContext()

    await Promise.all(
        new Array(times).fill(0).map(async(_, idx) => {

            markStart(idx)
            await callback(idx + 1)
            markEnd(idx)
            measure(idx) //TODO: fix marks values obviously exceeding actual execution time

        })
    )

    // let observer consume all check marks
    await new Promise(r => setTimeout(r, 1))

    return histogram

}

export const execQueue = async (name: string, callback: (idx: number) => unknown, times: number) => {

    const { markStart, markEnd, measure, histogram } = createMeasureContext()

    for(let i = 1; i <= times; i++) {

        markStart(i)
        await callback(i)
        markEnd(i)
        measure(i)

    }
    
    // let observer consume all check marks
    await new Promise(r => setImmediate(r))

    return histogram

}