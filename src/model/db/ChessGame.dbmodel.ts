import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { ChessGameMode, ChessGamePosition, IChessGame, IChessGameFinishInfo, IChessGamePlayer, IChessGameStatus } from "../../types/model/ChessGame.model";
import { BigIntTransformer, BooleanTransformer } from "../helpers/Transformers";
import { ChessGameFinishReason, ChessGameFinishResult } from "../../types/events/event_types/GameFinished.event";

@Entity({ name: 'chess_games' })
@Index('IDX_CHESS_GAME_MODE', ['mode'])
@Index('IDX_CHESS_GAME_CREATED_AT', ['createdAt']) // analytics query optimization
@Index('IDX_CHESS_GAME_RATING', ['rating']) // analytics query optimization
export class DbChessGame
implements IChessGame {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_CHESS_GAME_ID'
    })
    id!: number;

    @Column('varchar', { length: 32 })
    mode!: ChessGameMode

    @Column('bigint', BigIntTransformer)
    createdAt!: number;

    @Column('bigint', BigIntTransformer)
    rating!: number;

}

@Entity({ name: 'chess_games_status' })
@Index('IDX_CHESS_GAME_STATUS_GAME_ID', ['gameId'])
@Index('IDX_CHESS_GAME_STATUS_FINISHED', ['finished']) // analytics query optimization
@Index('IDX_CHESS_GAME_STATUS_DRAWN', ['drawn']) // analytics query optimization
@Index('IDX_CHESS_GAME_STATUS_WINNER_ID', ['winnerId']) // analytics query optimization
@Index('IDX_CHESS_GAME_STATUS_UPDATED_AT', ['updatedAt']) // analytics query optimization
@Index('IDX_CHESS_GAME_STATUS_GAMEFINISHED', ['gameId', 'finished']) // list finished games query optimization
export class DbChessGameStatus
implements IChessGameStatus {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_CHESS_GAME_STATUS_ID'
    })
    id!: number

    @Column('bigint', BigIntTransformer)
    gameId!: number;

    @Column('int', BooleanTransformer)
    finished!: boolean;

    @Column('int', BooleanTransformer)
    drawn!: boolean;

    @Column('bigint', {...BigIntTransformer, default: 0 })
    winnerId!: number;

    @Column('bigint', {...BigIntTransformer, default: 0 })
    updatedAt!: number

}

@Entity({ name: 'chess_game_players' })
@Index('IDX_CHESS_GAME_PLAYER_USERID', ['userId'])
@Index('IDX_CHESS_GAME_GAMEID', ['gameId'])
@Index('IDX_CHESS_GAME_PARTICIPANT', ['userId', 'gameId'])
export class DbChessGamePlayer
implements IChessGamePlayer {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'IDX_CHESS_GAME_PLAYER_ROWID'
    })
    id!: number

    @Column('bigint', BigIntTransformer)
    userId!: number;

    @Column('bigint', BigIntTransformer)
    gameId!: number;

    @Column('varchar', { length: 8 })
    position!: ChessGamePosition;

    @Column('int', {...BooleanTransformer, default: 0 })
    resigned!: boolean

}

@Entity({ name: 'chess_games_finished' })
@Index('IDX_CHESS_GAME_FINISH_INFO_GAMEID', ['gameId'])
@Index('IDX_CHESS_GAME_FINISH_INFO_USERID', ['userId'])
export class DbChessGameFinishInfo
implements IChessGameFinishInfo {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_CHESS_GAME_FINISH_REASON'
    })
    id!: number;

    @Column('bigint', BigIntTransformer)
    userId!: number;

    @Column('bigint', BigIntTransformer)
    gameId!: number;

    @Column('varchar', { length: 32 })
    result!: ChessGameFinishResult;

    @Column('varchar', { length: 64 })
    reason!: ChessGameFinishReason;

}