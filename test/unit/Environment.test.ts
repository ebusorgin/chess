import { expect } from 'chai'
import 'mocha'

describe('Test environment valiation', () => {

    it('Check NODE_ENV to mach `test`', () => {

        expect(process.env.NODE_ENV).eq('test')

    })

})