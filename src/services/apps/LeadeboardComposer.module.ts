import { Module } from "@nestjs/common";
import { ProfileDataProvider } from "../../providers/ProfileData.provider";
import { LeaderboardRollingComposer } from "../../providers/Leaderboards.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";


@Module({
    providers: [
        ServiceConfigurationProvider,
        ProfileDataProvider,
        LeaderboardRollingComposer
    ]
})
export class LeaderboardComposerModule {}