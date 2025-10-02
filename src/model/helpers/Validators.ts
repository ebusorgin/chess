

export const validateSafeSQLParam = (input: string) => {

    input = input
        .replaceAll(/\\/g, "\\\\")
        .replaceAll(/\'/g, "\\'")
    return !/[\%]/gmi.test(input)

}