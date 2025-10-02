import { DeskWinsCountersUpdateMessaging } from "../DeskWinsCounters.events";
import { MatchmakingFinishResultMessaging } from "../Matchmaking.events";
import { PrivateGamesFinishResultMessaging } from "../PrivateGamesFinish.events";


const mm = new MatchmakingFinishResultMessaging(),
    pg = new PrivateGamesFinishResultMessaging(),
    deskUpd = new DeskWinsCountersUpdateMessaging()

mm.subscribe(async msg => {
    if(msg.result == 'win') deskUpd.send({ userId: msg.userId, wins: 1 })
})

pg.subscribe(async msg => {
    if(msg.result == 'win') deskUpd.send({ userId: msg.userId, wins: 1 })
})