import { ChessGameMode } from "../../../types/model/ChessGame.model";
import { ApprovedDrawsMessaging } from "../ApprovedDraws.events";
import { MatchmakingFinishResultMessaging } from "../Matchmaking.events";
import { RatingUpdatesMessaging } from "../Rating.events";

const mm = new MatchmakingFinishResultMessaging(),
    rating = new RatingUpdatesMessaging(),
    draws = new ApprovedDrawsMessaging()

mm.subscribe(async msg => {

    const { userId, gameId, result } = msg,
        mode : ChessGameMode = 'online'

    let value = 0

    switch(result) {
        case 'draw':
            value = 3;
            break;
        case 'win':
            value = 15;
            break;
        case 'loss':
            value = -7;
            break;
        case 'interrupt':
            value = 0;
            break;
    }

    rating.send({
        userId, gameId, mode, value, stars: 0
    })

})

draws.subscribe(async msg => {

    const { gameId, mode, users } = msg

    if(mode != 'online') return

    users.map(userId => mm.send({ userId, gameId, result: 'draw' }))

})