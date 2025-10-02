
const FINGERPRINT_REGEX = /^(?<appName>x-chess)-(?<platform>\w+)\/(?<version>[^\s]+)\s+\(((Build\s+)?(?<build>\d+);)?(?<devModel>[^;]+);\s+(?<os>.+?)\s+(?<osver>.+)\)\s+(?<network>.+)/

export const validateDeviceFingerprint = (dev: string) => {

    return !!dev.match(FINGERPRINT_REGEX)//FINGERPRINT_REGEX.test(dev)

}

export const extractDeviceFingerprintData = (dev: string) => {
    return (dev.match(FINGERPRINT_REGEX) || { groups: undefined }).groups as {
        appName: string,
        platform: string,
        version: string,
        build?: string,
        devModel: string,
        os: string,
        osver: string,
        network: string
    } | undefined
}

