import { ChessGameMode } from "../types/model/ChessGame.model";

export const GAMECLOCK_FREEZE_TIMEOUT = 10_000;

export const ClockFreezeGamemodes : ChessGameMode[] = [
    'online', 'private'
]

const ClockInitialTimePerGamemodeDefault : { [mode in ChessGameMode]: number } = {
    
    'online': 600_000,
    'ai': -1,
    'private': 600_000,

    'lesson': -1,
    'puzzle': -1,

}

export const ClockInitialTimePerGamemode : { [mode in ChessGameMode]: number } = {
    
    ...ClockInitialTimePerGamemodeDefault
    
}

const ClockIncreasePerMoveDefault : { [mode in ChessGameMode]: number } = {

    'ai': 0,
    'online': 3_000,
    'private': 3_000,

    'lesson': 0,
    'puzzle': 0,

}

export const ClockIncreasePerMove : { [mode in ChessGameMode]: number } = {

    ...ClockIncreasePerMoveDefault

}

export const disableTimeControls = (mode: ChessGameMode) => {
    ClockInitialTimePerGamemode[mode] = -1;
    ClockIncreasePerMove[mode] = 0;
}

export const enableTimeControls = (mode: ChessGameMode) => {
    ClockInitialTimePerGamemode[mode] = ClockInitialTimePerGamemodeDefault[mode];
    ClockIncreasePerMove[mode] = ClockIncreasePerMoveDefault[mode];
}