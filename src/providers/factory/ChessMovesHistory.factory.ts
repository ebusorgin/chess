import { DbChessMove } from "../../model/db/ChessMove.dbmodel";
import { IChessGameMove } from "../../types/model/ChessGameMoves.model";
import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";

export class ChessMovesHistoryFactory extends DatabaseEntityFactory {

    constructor(){
        super([DbChessMove])
    }

    async addToHistory(moves: Omit<IChessGameMove, 'orderNum' | 'iat'>[]) {

        const len = await this.db.count(DbChessMove, { where: { gameId: moves[0].gameId }})

        return await Promise.all(moves.map(async (move, idx) => {

            const result = await this.db.save(DbChessMove, {...move, iat: new Date().getTime(), orderNum: len + idx })
            delete result['id']
            return result

        }))

    }

    async getHistory(gameId: number, props: Partial<IChessGameMove> = {}) {

        const history = await this.db.getMany(DbChessMove, { where: { gameId, ...props }, order: { orderNum: 'ASC' }})
        return history.map(move => { delete move.id; return move })

    }

    async getLastMove(gameId: number) {

        const last = await this.db.getOne(DbChessMove, { where: { gameId }, order: { orderNum: 'DESC' } })
        if(last) delete last.id
        return last

    }

    async clearHistory(gameId: number){

        await this.db.delete(DbChessMove, { gameId })
        
    }

}