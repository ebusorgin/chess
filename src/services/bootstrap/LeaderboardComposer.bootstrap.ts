import { NestFactory } from "@nestjs/core"
import { LeaderboardComposerModule } from "../apps/LeadeboardComposer.module"
import {SentryExceptionFilter} from "../../controllers/filters/sentry-exception.filter";


export const startLeaderboardComposerService = async() => {

    const app = await NestFactory.create(LeaderboardComposerModule)
    app.useGlobalFilters(new SentryExceptionFilter(process.env.SENTRY_DSN_LEADERBOARD_COMPOSER_SERVICE as string));
    app.enableShutdownHooks()

    await app.init()
    
}