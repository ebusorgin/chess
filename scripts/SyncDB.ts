import { DatabaseClient, setDBConnectionOverrides } from '../src/modules/DBClient.module'
import { DbUser } from '../src/model/db/User.dbmodel'
import { DbProfile, DbProfileSetting } from '../src/model/db/Profile.dbmodel'
import { DbFriendship } from '../src/model/db/Friendship.dbmodel'
import { DbFriendRequest } from '../src/model/db/FriendRequest.dbmodel'
import { DbExternalAuthUser } from '../src/model/db/ExternalAuthUser.dbmodel'
import { DbQueryLoggerExplicitParams } from '../src/modules/helpers/DbQueryLoggerExplicit.helper'
import { DbChessGame, DbChessGameFinishInfo, DbChessGamePlayer, DbChessGameStatus } from '../src/model/db/ChessGame.dbmodel'
import { DbChessMove } from '../src/model/db/ChessMove.dbmodel'
import { DbRatingEntry, DbRatingShiftStatRecord } from '../src/model/db/Ratings.dbmodel'
import { DbNotificationChannel } from '../src/model/db/NotificationChannel.dbmodel'
import { DbNotificationToken } from '../src/model/db/NotificationToken.dbmodel'
import { DbIAPTransactionLogEntry, DbIapTransfer, DbInAppSubscription } from '../src/model/db/InAppPurchase.dbmodel'
import { DbChessGameInvitation } from '../src/model/db/ChessGameInvite.dbmodel'
import { DbDesk } from '../src/model/db/Desk.dbmodel'
import { DbUserReport } from '../src/model/db/UserReport.dbmodel'
import { DbAppNotification } from '../src/model/db/AppNotification.dbmodel'
import { DbAppMetrics } from '../src/model/db/Metrics.dbmodel'
import { DbAchievementProgress } from '../src/model/db/AchievementProgress.dbmodel'
import { DbChatMember, DbChatMessage, DbChatRoom } from '../src/model/db/Chat.dbmodel'
import { DbRecurringNotificationStatus } from '../src/model/db/RecurringNotificationStatus.dbmodel'
import { DbRestrictionInitiator, DbUserRestriction } from '../src/model/db/UserRestrictions.dbmodel'
import {AdminEventsLog, DbAdmin} from "../src/model/db/Admin.dbmodel";

setDBConnectionOverrides({
    synchronize: true,
    logging: false,
    logger: new DbQueryLoggerExplicitParams({
        ignoreSelectQueries: true
    })
});

const client = new DatabaseClient([
    DbUser,
    DbProfile,
    DbFriendship,
    DbFriendRequest,
    DbExternalAuthUser,
    DbChessGame,
    DbChessGameStatus,
    DbChessGameFinishInfo,
    DbChessGamePlayer,
    DbChessGameInvitation,
    DbChessMove,
    DbRatingEntry,
    DbRatingShiftStatRecord,
    DbProfileSetting,
    DbNotificationChannel,
    DbNotificationToken,
    DbInAppSubscription,
    DbIAPTransactionLogEntry,
    DbIapTransfer,
    DbDesk,
    DbUserReport,
    DbAppNotification,
    DbAppMetrics,
    DbAchievementProgress,
    DbChatRoom,
    DbChatMember,
    DbChatMessage,
    DbRecurringNotificationStatus,
    DbRestrictionInitiator,
    DbUserRestriction,
    AdminEventsLog,
    DbAdmin
])

;(async() => {

    await client.connect()
    await client.close()

})();
