import { DbChessGameInvitation } from "../../model/db/ChessGameInvite.dbmodel";
import { ChessGameMode, ChessGamePosition } from "../../types/model/ChessGame.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { base62Decode, base62Encode } from "../../modules/helpers/BaseEncoding.helpers";
import { GameNotFoundError } from "../../types/errors/GameAccessibility.errors";
import { AlreadyExistsError, RecordExpiredError, RecordInvalidatedError } from "../../types/errors/Idempotence.errors";
import { PRIVATE_GAME_INVITATION_TTL } from "../../constants/PrivateGames.constants";
import { AccessDeniedError } from "../../types/errors/Access.errors";
import { IsNull, MoreThanOrEqual } from "typeorm";

export class GameInvitesFactory 
extends DatabaseEntityFactory {

    constructor(){
        super([DbChessGameInvitation])
    }

    async createInvitation(issuer: number, mode: ChessGameMode, playside: ChessGamePosition, recipient: number = 0)
    : Promise<{ invite: DbChessGameInvitation, isNew: boolean, isMutual: boolean }> {

        if(recipient) {
            const incoming = await this.getIncomingDirectInvites(recipient)
            if(incoming.length) {
                if(incoming.find(inc => inc.issuer != issuer))
                    throw new AlreadyExistsError('Invitation recipient already has active incoming game invite from other player')
                return { invite: incoming[0], isNew: false, isMutual: false }
            }
            const outgoing = await this.getIncomingDirectInvites(issuer, recipient)
            if(outgoing.length) return { invite: outgoing[0], isNew: false, isMutual: true }
        }

        const entry = new DbChessGameInvitation()
        entry.issuer = issuer
        entry.mode = mode
        entry.playside = playside
        entry.iat = Date.now()
        entry.recipient = recipient
        return { invite: await this.db.save(DbChessGameInvitation, entry), isNew: true, isMutual: false }

    }

    getInvitationToken(entry: DbChessGameInvitation){
        const buf = Buffer.alloc(16)
        buf.writeBigUInt64BE(BigInt(entry.id), 0)
        buf.writeBigUInt64BE(BigInt(entry.issuer), 8)
        return base62Encode(buf)
    }

    decodeInvitationToken(token: string){
        const decoded = base62Decode(token),
            leading = Buffer.alloc(16 - decoded.length).fill(0),
            buf = Buffer.concat([leading as Uint8Array, decoded as Uint8Array])
        const id = Number(buf.readBigUInt64BE(0))
        const issuer = Number(buf.readBigUint64BE(8))
        return { id, issuer }
    }

    async acceptInvitation(token: string, accepted_by: number){
        const { id, issuer } = this.decodeInvitationToken(token)
        const entry = await this.db.getOne(DbChessGameInvitation, { where: { id, issuer }})
        if(!entry) throw new GameNotFoundError('Game invitation #'+id+' issued by #'+issuer+' has not been found')
        if(entry.accepted_by || entry.rejected_by) throw new RecordInvalidatedError(
            'Game invitation #'+id+' issued by #'+issuer+' has already been accepted or rejected'
        )
        if(entry.iat + PRIVATE_GAME_INVITATION_TTL < Date.now())
            throw new RecordExpiredError(
                'Game invitation #'+id+' issued by #'+issuer+' has been timed out'
            )
        if(entry.recipient && entry.recipient != accepted_by)
            throw new AccessDeniedError(
                'Game initation #'+id+' issued by #'+issuer+' is meant to be accepted by another player'
            )
        entry.accepted_by = accepted_by
        await this.db.save(DbChessGameInvitation, entry)
        return entry
    }

    async getInvitationByToken(token: string){

        const { id, issuer } = this.decodeInvitationToken(token)
        const entry = await this.db.getOne(DbChessGameInvitation, { where: { id, issuer }})
        if(!entry) throw new GameNotFoundError('Game invitation #'+id+' issued by #'+issuer+' has not been found')

        return entry

    }

    async getIncomingDirectInvites(recipient: number, issuer?: number) {

        return await this.db.getMany(DbChessGameInvitation, {
            where: {
                issuer, recipient,
                iat: MoreThanOrEqual(Date.now() - PRIVATE_GAME_INVITATION_TTL),
                accepted_by: IsNull(), rejected_by: IsNull()
            }
        })

    }

    async getOutgoingDirectInvites(issuer: number, recipient?: number) {

        return await this.db.getMany(DbChessGameInvitation, {
            where: {
                issuer, recipient,
                iat: MoreThanOrEqual(Date.now() - PRIVATE_GAME_INVITATION_TTL),
                accepted_by: IsNull(), rejected_by: IsNull()
            }
        })

    }
    
    async assignGameToInvite(inviationId: number, gameId: number) {
        const entry = await this.db.getOne(DbChessGameInvitation, { where: { id: inviationId } })
        if(!entry) throw new GameNotFoundError('Game invitation #'+inviationId+' has not been found')
        entry.gameId = gameId
        await this.db.save(DbChessGameInvitation, entry)
        return entry
    }

    async rejectInvitation(token: string, rejectedBy: number){

        const { id, issuer } = this.decodeInvitationToken(token)

        const entry = await this.db.getOne(DbChessGameInvitation, { where: { id, issuer }})

        if(!entry) throw new GameNotFoundError('Game invitation #'+id+' issued by #'+issuer+' has not been found')

        if(entry.accepted_by) throw new RecordInvalidatedError(
            'Game invitation #'+id+' issued by #'+issuer+' has already been accepted'
        )

        entry.rejected_by = rejectedBy

        await this.db.save(DbChessGameInvitation, entry)

        return entry

    }

}