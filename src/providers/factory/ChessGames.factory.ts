import { Not, SelectQueryBuilder } from "typeorm";
import { DbChessGame, DbChessGameFinishInfo, DbChessGamePlayer, DbChessGameStatus } from "../../model/db/ChessGame.dbmodel";
import { ChessActiveGamesListEntry, ChessFinishedGamesListEntry, ChessGameMode, ChessGamePosition, IChessGame, IChessGameFinishInfo, IChessGamePlayer, IChessGameStatus, SupportedChessGameModes } from "../../types/model/ChessGame.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import { ChessGameFinishReason, ChessGameFinishResult } from "../../types/events/event_types/GameFinished.event";
import { DbChessMove } from "../../model/db/ChessMove.dbmodel";
import { getMinMovesForNonInterruptedGame } from "../../constants/GamesListing.constants";

const LAST_ACTIVE_GAMES_LIST_LIMIT = 50

export class ChessGamesFactory
extends DatabaseEntityFactory {

    constructor(){
        super([
            DbChessGame, DbChessGamePlayer, DbChessGameStatus, DbChessGameFinishInfo,
            DbChessMove
        ])
    }

    private async createDefaultStatusEntry(gameId: number) {

        return (await this.db.save<IChessGameStatus>(DbChessGameStatus, {
            gameId, finished: false, drawn: false,
            winnerId: 0, updatedAt: 0
        }))

    }

    async createGame(mode: ChessGameMode, rating: number = 0): Promise<{ game: IChessGame, status: IChessGameStatus }> {

        const game = (await this.db.save<Omit<IChessGame, 'id'>>(DbChessGame, {
                mode, rating, createdAt: new Date().getTime()
            })) as IChessGame,
            status = await this.createDefaultStatusEntry(game.id)

        return { game, status }

    }

    private createParticipatedGamesQuery(userId: number, withMoves: boolean) {

        const query = this.db.connection.createQueryBuilder()
            .select()
            .from(DbChessGamePlayer, 'gp')
            .innerJoin(DbChessGameStatus, 'gs', 'gs."gameId" = gp."gameId"')
            .innerJoin(DbChessGame, 'g', 'gp."gameId" = g."id"')
            .where('gp."userId" = :userId', { userId })

        if(withMoves) {
            query.leftJoin(DbChessMove, 'mv', 'mv."gameId" = gp."gameId"')
                .addSelect('COUNT(mv."id")', 'total_moves')
                .addGroupBy('g."id", gp."position", fi."result", fi."reason", op."userId", op."position", op."resigned"')
                .andHaving('COUNT(mv."id") >= :minMoves', {
                    minMoves: getMinMovesForNonInterruptedGame()
                })
        }

        return query

    }

    async countFinishedGames(
        userId: number,
        from: number,
        modes: ChessGameMode[] = SupportedChessGameModes,
        withMoves: boolean,
        qb?: (qb: SelectQueryBuilder<any>) => SelectQueryBuilder<any>
    ) : Promise<number> {

        let query = this.createParticipatedGamesQuery(userId, withMoves)
            .leftJoin(DbChessGameFinishInfo, 'fi', 'fi."gameId" = gp."gameId" AND fi."userId" = gp."userId"')
            .andWhere('gs."finished" = 1')
            .andWhere('gs."updatedAt" >= :from', { from })
            .andWhere(`g.mode IN (${modes.map(m => `'${m}'`).join(',')})`)

        if(qb) query = qb(query)
            
        return await query.getCount()

    }

    async countActiveGames(
        userId: number,
        from: number,
        modes: ChessGameMode[] = SupportedChessGameModes
    ): Promise<number> {

        let query = this.createParticipatedGamesQuery(userId, false)
            .leftJoin(DbChessGameFinishInfo, 'fi', 'fi."gameId" = gp."gameId" AND fi."userId" = gp."userId"')
            .andWhere('gs."finished" = 0')
            .andWhere('gs."updatedAt" >= :from', { from })
            .andWhere(`g.mode IN (${modes.map(m => `'${m}'`).join(',')})`)
            
        return await query.getCount()

    }

    async getLastActiveGames(userId: number, mode?: ChessGameMode[]): Promise<ChessActiveGamesListEntry[]> {

        return (await this.createParticipatedGamesQuery(userId, false)
            .andWhere('gs."finished" = 0')
            .andWhere(mode ? `g.mode IN (${mode.map(m => `'${m}'`).join(',')})` : '1=1', { mode })
            .orderBy('g."id"', 'DESC')
            .limit(LAST_ACTIVE_GAMES_LIST_LIMIT)
            .getRawMany() as (
                IChessGame & IChessGamePlayer & IChessGameStatus
            )[]).map(entry => {
                const {
                    gameId, position, mode, rating, createdAt
                } = entry
                return {
                    gameId: +gameId, position, mode, rating: +rating, createdAt: +createdAt
                }
            })

    }

    async getLastFinishedGames(
        userId: number,
        limit: number,
        page: number,
        withMoves: boolean,
        mode?: ChessGameMode[]
    ): Promise<ChessFinishedGamesListEntry[]> {

        let query = this.createParticipatedGamesQuery(userId, withMoves)

        query = query.innerJoin(DbChessGameFinishInfo, 'fi', 'fi."gameId" = gp."gameId" AND fi."userId" = gp."userId"')
            .andWhere('gs."finished" = 1')
            .orderBy('g."id"', 'DESC')
            .offset(page * limit)
            .limit(limit)

        if(mode) query = query.andWhere(`g.mode IN (${mode.map(m => `'${m}'`).join(',')})`)

        // add opponent info
        query = query.innerJoin(DbChessGamePlayer, 'op', 'op."gameId" = gp."gameId" AND op."position" != gp."position"')
            .select('g."id"', 'gameId')
            .addSelect('gp."position"', 'position')
            .addSelect('g."mode"', 'mode')
            .addSelect('g."rating"', 'rating')
            .addSelect('fi."result"', 'result')
            .addSelect('fi."reason"', 'reason')
            .addSelect('g."createdAt"', 'createdAt')
            //.addSelect('m."moves"', 'moves')
            .addSelect('op."userId"', 'opponentId')
            .addSelect('op."position"', 'opponentPosition')
            .addSelect('op."resigned"', 'opponentResigned')
        return (await query.getRawMany() as (
                IChessGame &
                IChessGamePlayer &
                IChessGameStatus &
                IChessGameFinishInfo &
                { 
                    opponentId: string, opponentPosition: 'w' | 'b', opponentResigned: string
                }
            )[]).map(entry => {
                const {
                    gameId, position, mode, rating, result, reason, createdAt,
                    opponentId, opponentPosition, opponentResigned
                } = entry
                return {
                    gameId: +gameId, position, mode, rating: +rating, result, reason, createdAt: +createdAt,
                    opponent: opponentId ? ({
                        userId: +opponentId,
                        position: opponentPosition,
                        resigned: !!+opponentResigned
                    } as IChessGamePlayer) : undefined
                }
            })

    }

    async getTotalFinishedGames(
        userId: number,
        withMoves: boolean,
        mode?: ChessGameMode[]
    ) {

        let query = this.createParticipatedGamesQuery(userId, withMoves)
            .andWhere('gs."finished" = 1')
            .andWhere(mode ? `g.mode IN (${mode.map(m => `'${m}'`).join(',')})` : '1=1')
            
        return await query.getCount()

    }

    async getPlayedGamesStats(
        userId: number,
        positions: ChessGamePosition[],
        mode: 'all' | ChessGameMode[],
        withMoves: boolean,
        from: number = 0
    ){

        let query = this.createParticipatedGamesQuery(userId, withMoves)
            .andWhere('gs."finished" = 1')
            .andWhere(`gp."position" IN (${
                positions.map(p => "'"+p+"'").join(',')
            })`)
            .andWhere(from ? '(g IS NOT NULL AND g."createdAt" >= :from)': '1=1', { from })

        if(mode != 'all') query.andWhere(`g."mode" IN (${mode.map(m => `'${m}'`).join(',')})`)

        const [won, lost, drawn] = await Promise.all([
            query.clone().andWhere('gs."winnerId" = gp."userId"').getCount(),
            query.clone().andWhere('gs."winnerId" != gp."userId" AND gs."drawn" != 1').getCount(),
            query.clone().andWhere('gs."drawn" = 1').getCount()
        ])

        return { won, lost, drawn }

    }

    async getFinishedGamesCountByMode(userId: number, mode: ChessGameMode, withMoves: boolean, from: number = 0) {

        const query = this.createParticipatedGamesQuery(userId, withMoves)
            .andWhere('gs."finished" = 1')
            .andWhere('g."mode" = :mode', { mode })
            .andWhere('g."createdAt" >= :from', { from })

        return await query.getCount()

    }

    async getById(gameId: number) {

        return await this.db.getOne(DbChessGame, { where: { id: gameId }})

    }

    async getStatus(gameId: number) {

        const status = await this.db.getOne(DbChessGameStatus, { where: { gameId }})
        return status || await this.createDefaultStatusEntry(gameId)

    }

    async assignPlayer(userId: number, gameId: number, position: ChessGamePosition) {

        const [existing, opposite] = await Promise.all([
            this.db.getOne(DbChessGamePlayer, { where: { gameId, position } }),
            this.db.getMany(DbChessGamePlayer, { where: { gameId, position: Not(position) }})
        ])
        if(existing){

            if(existing.userId != userId)
                throw new Error(
                    `User #${
                        existing.userId
                    } already assigned as player of game #${gameId} while attempting to assign #${userId}`
                )
            else return existing

        }
        for(let opp of opposite)
            if(opp.userId == userId)
                throw new Error(`User #${userId} already assigned as "${opp.position}" while trying to assign as "${position}"`)

        const player : IChessGamePlayer = {
            userId, gameId, position, resigned: false
        }

        await this.db.save(DbChessGamePlayer, player)

        return player

    }

    async getPlayerPlayside(userId: number, gameId: number) {

        const entry = await this.db.getOne(DbChessGamePlayer, { where: { userId, gameId }})
        return entry ? entry.position : undefined

    }

    async resignPlayer(userId: number, gameId: number) {{

        await this.db.updateMany(DbChessGamePlayer, { resigned: true }, { userId, gameId })

    }}

    async getPlayersOfGame(gameId: number){

        return await this.db.getMany(DbChessGamePlayer, { where: { gameId } })

    }

    async updateGameStatus(gameId: number, status: Partial<Omit<IChessGameStatus, 'gameId' | 'updatedAt'>>) {

        status['updatedAt'] = new Date().getTime()
        status['gameId'] = gameId
        delete status['id']
        let gameStatus = await this.db.getOne(DbChessGameStatus, { where: { gameId }})
        if(!gameStatus) gameStatus = await this.db.save(DbChessGameStatus, { gameId, ...status } as DbChessGameStatus)
        else await this.db.updateMany(DbChessGameStatus, { ...status }, { gameId })
        return {...gameStatus, ...status} as IChessGameStatus

    }

    async setGameFinishInfo(gameId: number, userId: number, result: ChessGameFinishResult, reason: ChessGameFinishReason) {

        let info = await this.db.getOne(DbChessGameFinishInfo, { where: { gameId, userId } })
        if(!info) {
            info = new DbChessGameFinishInfo()
            Object.assign(info, { gameId, userId, result, reason })
        } else {
            Object.assign(info, result, reason)
        }
        return await this.db.save(DbChessGameFinishInfo, info)

    }

    async getGameFinishInfo(gameId: number, userId?: number) {

        return await this.db.getOne(DbChessGameFinishInfo, { where: userId ? { gameId, userId } : { gameId } })

    }

    async flushAllGames(userId: number){

        await this.db.delete(DbChessGamePlayer, { userId })
        //await this.db.updateMany(DbChessGameStatus, { winnerId: 0, drawn: true }, { winnerId: userId })
        await this.db.delete(DbChessGameStatus, { winnerId: userId })

    }

}