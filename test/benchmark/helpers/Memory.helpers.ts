import v8 from 'v8'

export const startMemoryTracing = async () => {

    return v8.getHeapStatistics()

}

export const memoryTracingBreakpoint = (mem: v8.HeapInfo) => {

    let totalMem = v8.getHeapStatistics()

    let keys : (keyof v8.HeapInfo | string)[] = [
        'total_heap_size',
        'total_heap_size_executable',
        'total_physical_size',
        'total_available_size',
        'used_heap_size',
        'malloced_memory',
        'peak_malloced_memory'
    ]

    for(let key of keys)
        //@ts-ignore
        totalMem[key] = totalMem[key] - mem[key]

    console.log('** MEM USAGE DELTA:')

    for (const [key,value] of Object.entries(totalMem)){
        if(keys.indexOf(key) != -1)
            console.log(`-- ${key}: ${value/1000000}MB `)
    }

    console.log('** MEM CONTEXT INFO')
    console.log('native contexts change:', totalMem.number_of_native_contexts - mem.number_of_native_contexts)
    console.log('detached contexts:', totalMem.number_of_detached_contexts)

    console.log('')

    mem = v8.getHeapStatistics()

    return mem

}