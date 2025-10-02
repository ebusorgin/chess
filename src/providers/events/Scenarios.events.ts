import { Subject } from "rxjs";
import { ChessGameMode } from "../../types/model/ChessGame.model";
import { EventMessagingInterface } from "./Common";

export type ScenarioFinishResultMessage = {

    userId: number
    gameId: number
    mode: ChessGameMode
    challengeId: number
    attempts: number
    prev?: number
    moves: number

}

const FinishedScenarios = new Subject<ScenarioFinishResultMessage>

export class ScenarioFinishResultMessaging 
implements EventMessagingInterface<ScenarioFinishResultMessage> {

    send(message: ScenarioFinishResultMessage): this {
        FinishedScenarios.next(message)
        return this
    }

    subscribe(listener: (message: ScenarioFinishResultMessage) => Promise<void>): ({ unsubscribe: () => void; }) {
        return FinishedScenarios.subscribe(listener)
    }

}