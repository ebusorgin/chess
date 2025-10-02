import 'mocha'
import { GameInvitesFactory } from '../../../src/providers/factory/GameInvites.factory'
import { expect } from 'chai'
import { DbChessGameInvitation } from '../../../src/model/db/ChessGameInvite.dbmodel'
import { AlreadyExistsError } from '../../../src/types/errors/Idempotence.errors'
import { AccessDeniedError } from '../../../src/types/errors/Access.errors'
import { UsersFactory } from '../../../src/providers/factory/Users.factory'

describe('GameInvitesFactory unit tests', () => {

    const factory = new GameInvitesFactory()

    const users = new UsersFactory()

    let u1: number, u2: number, u3: number

    before(async function(){

        await users.init()

        u1 = (await users.createUser()).id
        u2 = (await users.createUser()).id
        u3 = (await users.createUser()).id

        await factory.init()

    })

    after(async function(){

        await factory.destroy()
        await users.destroy()

    })

    let entry : DbChessGameInvitation

    it('Create invitation: should succeed', async function(){

        const now = Date.now()

        const { invite } = await factory.createInvitation(u1, 'private', 'w')
        entry = invite
        expect(entry).not.undefined
        expect(entry.id).above(0)
        expect(entry.issuer).eq(u1)
        expect(entry.mode).eq('private')
        expect(entry.iat).gte(now)
        expect(entry.accepted_by).null
        expect(entry.gameId).null

    })

    let token: string

    it('Encode & decode invitation token: should produce unique base62 encoded result and decode back to initial params', function() {

        if(!entry) return this.skip()
        
        token = factory.getInvitationToken(entry)
        expect(token).not.undefined
        expect(token.length).lte(22)

        const { id, issuer } = factory.decodeInvitationToken(token)
        expect(id).eq(1)
        expect(issuer).eq(u1)

    })

    it('Accept inviation with created game: should succeed & update invitation entry', async function(){

        if(!entry || !token) return this.skip()

        const result = await factory.acceptInvitation(token, u2)
        expect(result).not.undefined

        expect(result.id).eq(entry.id)
        expect(result.issuer).eq(entry.issuer)
        expect(result.iat).eq(entry.iat)
        expect(result.mode).eq(entry.mode)
        expect(result.accepted_by).eq(u2)

        const withGame = await factory.assignGameToInvite(result.id, 42)
        expect(withGame.id).eq(result.id).eq(entry.id)
        expect(withGame.gameId).eq(42)

    })

    describe('Direct invitations', () => {

        let token: string

        it('Create directed invitation for specific user: should succeed & record recipient ID', async function(){

            const { invite, isNew } = await factory.createInvitation(u1, 'private', 'w', u2)
            expect(invite.recipient).eq(u2)

            token = factory.getInvitationToken(invite)

        })

        it('Get pending invites: should succeed & list currently active invites', async function(){

            const [incoming] = await factory.getIncomingDirectInvites(u2)
            expect(incoming).not.undefined
            expect(incoming.recipient).eq(u2)
            expect(incoming.issuer).eq(u1)

            const [outgoing] = await factory.getOutgoingDirectInvites(u1)
            expect(outgoing).not.undefined
            expect(outgoing.issuer).eq(u1)
            expect(outgoing.recipient).eq(u2)

        })

        it('Try sending another direct invite while previous is still active: should error', async function(){

            try {
                await factory.createInvitation(u1, 'private', 'w', u2)
            } catch(ex) {
                expect(ex instanceof AlreadyExistsError).eq(true)
            }

        })

        it('Try accepting direct invite by wrong user: should error', async function(){

            try {
                await factory.acceptInvitation(token, u3)
            } catch(ex){
                expect(ex instanceof AccessDeniedError).eq(true)
            }

        })

        it('Accept invitation by recipient: should succeed', async function(){

            const entry = await factory.acceptInvitation(token, u2)
            expect(entry).not.undefined

            expect(entry.issuer).eq(u1)
            expect(entry.recipient).eq(u2)
            expect(entry.accepted_by).eq(u2)

        })

    })

})