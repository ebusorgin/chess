

export const getReplicaName = (onUndefinedError: boolean = false) => {

    const replicaNameArg = process.argv.find(arg => arg.match('name='))

    if(!replicaNameArg && onUndefinedError) {
        throw new Error('Application replica process should run with name=<replica_name> command argument')
    }

    const replicaName = (replicaNameArg || 'name=chess').replace('name=', '')

    return replicaName+(process.env.NODE_APP_INSTANCE || '')

}