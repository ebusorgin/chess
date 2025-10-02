

export type IGameClockData<GamePositionType extends string | number | symbol> = {

    [P in GamePositionType]: number

} & { next: GamePositionType }

export type IGameClockControlData<GamePositionType extends string | number | symbol>
= IGameClockData<GamePositionType> & {
    upd: number,
    frozenAt: {
        [P in GamePositionType]?: number
    }
}