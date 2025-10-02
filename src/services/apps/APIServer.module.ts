import { Module } from "@nestjs/common";
import { GuestAuthenticationProvider } from "../../providers/auth/GuestAuthentication.provider";
import { GuestAuthController } from "../../controllers/auth/GuestAuth.controller";
import { RefreshTokensController } from "../../controllers/auth/RefreshToken.controller";
import { ProfileDataProvider } from "../../providers/ProfileData.provider";
import { UserProfileController } from "../../controllers/profile/UserProfile.controller";
import { FriendListProvider } from "../../providers/FriendLists.provider";
import { FriendshipController } from "../../controllers/friendship/Friendship.controller";
import { FirebaseAuthProvider } from "../../providers/auth/FirebaseAuth.provider";
import { FirebaseAuthController } from "../../controllers/auth/FirebaseAuth.controller";
import { GameFlowHandlersProvider } from "../../providers/GameFlowHandlers.provider";
import { PrivateGameHandlersProvider } from "../../providers/PrivateGames.provider";
import { GameFlowController } from "../../controllers/game/Game.controller";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { ExecutionTimeLogger } from "../../providers/interceptors/RequestTime.interceptor";
import { AWSS3BucketAccessProvider } from "../../providers/vendor/AWS.S3Bucket.provider";
import { AvatarUploadsProvider } from "../../providers/AvatarUpload.provider";
import { AvatarUploadController } from "../../controllers/upload/AvatarUpload.controller";
import { LeaderboardsProvider } from "../../providers/Leaderboards.provider";
import { RatingController } from "../../controllers/rating/Rating.controller";
import { ProfileSettingsController } from "../../controllers/profile/ProfileSettings.controller";
import { GameStatsProvider } from "../../providers/GameStats.provider";
import { GameStatsController } from "../../controllers/game/GameStats.controller";
import { ServiceNotificationsProvider } from "../../providers/ServiceNotifications.provider";
import { ResponseStatusNotifier } from "../../providers/interceptors/ErrorNotifier.interceptor";
import { ScheduledTasksManager } from "../../providers/misc/ScheduledTasks.provider";
import { MatchmakingProvider } from "../../providers/Matchmaking.provider";
import { MatchmakingController } from "../../controllers/matchmaking/Matchmaking.controller";
import { PushNotificationsProvider } from "../../providers/PushNotifications.provider";
import { NotificationController } from "../../controllers/notification/Notification.controller";
import { PaywallProvider } from "../../providers/Paywall.provider";
import { GameDrawHandlersProvider } from "../../providers/GameDrawHandlers.provider";
import { GameDrawsController } from "../../controllers/game/Draws.controller";
import { GamesListingController } from "../../controllers/game/GamesList.controller";
import { GameInvitesController } from "../../controllers/game/GameInvites.controller";
import { GameClockHandlersProvider } from "../../providers/GameClockHandlers.provider";
import { DesksProvider } from "../../providers/Desks.provider";
import { DesksController } from "../../controllers/profile/Desk.controller";
import { UserReportsProvider } from "../../providers/UserReports.provider";
import { UserReportsController } from "../../controllers/reporting/UserReports.controller";
import { AppNotificationsController } from "../../controllers/notification/AppNotifications.controller";
import { AppNotificationsProvider } from "../../providers/AppNotifications.provider";
import { AppMetricsReporterProvider } from "../../providers/MetricsReporter.provider";
import { AchievementsController } from "../../controllers/achievements/Achievements.controller";
import { UserAPIRequestsLogger } from "../../providers/interceptors/UserRequestsLogger.interceptor";
import { AchievementsInfoProvider } from "../../providers/Achievements.provider";
import { UploadFilterProvider } from "../../providers/vendor/abstract/UploadFilter.provider";
import { AWSRekognitionProvider } from "../../providers/vendor/AWS.Rekognition.provider";
import { GameMessagingProvider } from "../../providers/GameMessaging.provider";
import { GameMessagingController } from "../../controllers/chat/GameMessaging.controller";
import { DeviceFingerprintInterceptor } from "../../providers/interceptors/DeviceFingerprint.interceptor";
import { IAPController } from "../../controllers/iap/IAP.controller";
import { UserRestrictionsProvider } from "../../providers/UserRestrictions.provider";
import { ServiceConfigurationProvider } from "../../providers/Configuration.provider";
import {ChessAIGamesProvider} from "../../providers/AIGames.provider";

@Module({

    providers: [

        ServiceConfigurationProvider,

        UserRestrictionsProvider,

        GuestAuthenticationProvider,
        FirebaseAuthProvider,
        ProfileDataProvider,
        DesksProvider,
        FriendListProvider,
        ScheduledTasksManager,
        PaywallProvider,

        GameFlowHandlersProvider,
        GameClockHandlersProvider,
        GameDrawHandlersProvider,
        
        PrivateGameHandlersProvider,
        MatchmakingProvider,
        ChessAIGamesProvider,
        
        AWSS3BucketAccessProvider,
        AvatarUploadsProvider,
        LeaderboardsProvider,
        GameStatsProvider,
        UserReportsProvider,
        AchievementsInfoProvider,
        PushNotificationsProvider,
        AppNotificationsProvider,
        AppMetricsReporterProvider,
        GameMessagingProvider,
        ServiceNotificationsProvider,
        {
            provide: APP_INTERCEPTOR,
            useClass: DeviceFingerprintInterceptor,
        },
        {
            provide: UploadFilterProvider,
            useClass: process.env.AVATAR_UPLOAD_VENDOR_FILTER == '1'
                ? AWSRekognitionProvider : UploadFilterProvider
        },
        {
            provide: APP_INTERCEPTOR,
            useClass: ExecutionTimeLogger,
        },
        {
            provide: APP_INTERCEPTOR,
            useClass: UserAPIRequestsLogger,
        },
        {
            provide: APP_INTERCEPTOR,
            useClass: ResponseStatusNotifier,
        },
    ],
    controllers: [
        RefreshTokensController,
        GuestAuthController,
        FirebaseAuthController,
        UserProfileController,
        ProfileSettingsController,
        DesksController,
        FriendshipController,
        AvatarUploadController,
        GameFlowController,
        GameDrawsController,
        GameInvitesController,
        RatingController,
        GameStatsController,
        GamesListingController,
        MatchmakingController,
        NotificationController,
        UserReportsController,
        AppNotificationsController,
        AchievementsController,
        GameMessagingController,
        IAPController,
    ]

})
export class APIServer {}