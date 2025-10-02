

export const splitByChunks = <DataType = any>(arr: DataType[], chunkSize: number): DataType[][] => {
    return arr.flatMap((_, i) => (i % chunkSize === 0 ? [arr.slice(i, i + chunkSize)] : []))
}