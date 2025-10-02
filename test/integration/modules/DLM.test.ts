import 'mocha'
import { expect } from 'chai'
import { DLM, DLMLockType } from '../../../src/modules/DistributedLock.module'

describe('DistributedLockManager integration tests', () => {

    let lock: DLMLockType

    it('Acquire lock for resource: should succeed', async function(){

        lock = await DLM.acquire(['test'], 500)

    })

    it('Acquire another lock for same resource: should timeout', async function(){

        const result = await Promise.race([

            new Promise(r => {
                DLM.acquire(['test'])
                    .then(lock => {
                        DLM.release(lock)
                        r(lock)
                    })
            }),

            new Promise((r) => setTimeout(r, 100))
        ])

        expect(result).undefined

        DLM.release(lock)

    })

    it('Execute async operations with varied duration using locks: should keep order', async function(){

        let op1 = false, op2 = false

        let op1Lock = await DLM.acquire(['test'])

        const result = await Promise.all([

            new Promise((resolve, reject) => {

                setTimeout(() => {

                    if(op2) reject('Op #2 executed before op #1 released a lock!')

                    DLM.release(op1Lock)
                    
                    op1 = true
                    resolve('test1')

                }, 100)

            }),
            new Promise((resolve, reject) => {

                DLM.acquire(['test']).then(lock => {

                    if(!op1) reject('Op #2 acquired lock before op #1 finished!')

                    setTimeout(() => {

                        op2 = true

                        DLM.release(lock)

                        resolve('test2')

                    }, 50)

                })

            })

        ])

        expect(result.length).eq(2)
        expect(result[0]).eq('test1')
        expect(result[1]).eq('test2')
        
    })

})