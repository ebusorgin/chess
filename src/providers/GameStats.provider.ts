import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ChessGamesFactory } from "./factory/ChessGames.factory";
import { ChessGameMode, ChessGamePosition } from "../types/model/ChessGame.model";

@Injectable()
export class GameStatsProvider
implements OnApplicationBootstrap, OnApplicationShutdown {

    private games: ChessGamesFactory

    constructor(){
        this.games = new ChessGamesFactory()
    }

    async onApplicationBootstrap() {
        await this.games.init()
    }

    async onApplicationShutdown(signal?: string) {
        await this.games.destroy()
    }

    async getGamesPlayedStats(
        userId: number,
        positions: ChessGamePosition[],
        mode: 'all' | ChessGameMode[],
        from: number = 0
    ) {

        return await this.games.getPlayedGamesStats(userId, positions, mode, true, from)

    }

}