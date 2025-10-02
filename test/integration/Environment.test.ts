import { expect } from 'chai'
import 'mocha'

describe('Test environment valiation', () => {

    it('Check NODE_ENV not to mach `test`', () => {

        expect(process.env.NODE_ENV).not.eq('test')

    })

})