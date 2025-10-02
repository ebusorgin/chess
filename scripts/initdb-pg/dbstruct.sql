CREATE TABLE IF NOT EXISTS "users" ("id" SERIAL NOT NULL, "createdAt" bigint NOT NULL, "lastOnline" bigint NOT NULL DEFAULT '0', "isOnline" integer NOT NULL DEFAULT '0', CONSTRAINT "IDX_USER_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_USER_IS_ONLINE" ON "users" ("isOnline") ;
CREATE INDEX IF NOT EXISTS "IDX_USER_LAST_ONLINE" ON "users" ("lastOnline") ;
CREATE INDEX IF NOT EXISTS "IDX_USER_CREATED_AT" ON "users" ("createdAt") ;
CREATE TABLE IF NOT EXISTS "profiles" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "displayName" character varying(64) NOT NULL, "bio" character varying(256) NOT NULL DEFAULT '', "avatar" character varying(512) NOT NULL DEFAULT '', "country" character varying(8) NOT NULL DEFAULT '', "hidden" integer NOT NULL DEFAULT '0', CONSTRAINT "IDX_PROFILE_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_PROFILE_COUNTRY" ON "profiles" ("country") ;
CREATE INDEX IF NOT EXISTS "IDX_PROFILE_NAME" ON "profiles" ("displayName") ;
CREATE INDEX IF NOT EXISTS "IDX_PROFILE_USER_ID" ON "profiles" ("userId") ;
CREATE TABLE IF NOT EXISTS "profile_settings" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "name" character varying(128) NOT NULL, "value" character varying(256) NOT NULL, CONSTRAINT "IDX_USER_PROFILE_SETTING" UNIQUE ("userId", "name"), CONSTRAINT "IDX_PROFILE_SETTING_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_PROFILE_SETTING_NAME" ON "profile_settings" ("name") ;
CREATE INDEX IF NOT EXISTS "IDX_PROFILE_SETTING_USERID" ON "profile_settings" ("userId") ;
CREATE TABLE IF NOT EXISTS "friendships" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "with" bigint NOT NULL, "createdAt" bigint NOT NULL, CONSTRAINT "IDX_FRIENDSHIP_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_FRIENDSHIP_CREATED_AT" ON "friendships" ("createdAt") ;
CREATE INDEX IF NOT EXISTS "IDX_FRIENDSHIP_APPROVER" ON "friendships" ("with") ;
CREATE INDEX IF NOT EXISTS "IDX_FRIENDSHIP_INITIATOR" ON "friendships" ("userId") ;
CREATE TABLE IF NOT EXISTS "friend_requests" ("id" SERIAL NOT NULL, "from" bigint NOT NULL, "to" bigint NOT NULL, "iat" bigint NOT NULL, CONSTRAINT "IDX_FRIEND_REQUEST_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_FRIEND_REQUEST_ISSUED_AT" ON "friend_requests" ("iat") ;
CREATE INDEX IF NOT EXISTS "IDX_FRIEND_REQUEST_RECEIVER" ON "friend_requests" ("to") ;
CREATE INDEX IF NOT EXISTS "IDX_FRIEND_REQUST_SENDER" ON "friend_requests" ("from") ;
CREATE TABLE IF NOT EXISTS "auth_users" ("id" SERIAL NOT NULL, "uid" character varying(64) NOT NULL, "userId" bigint NOT NULL, "auth_type" character varying(32) NOT NULL, "auth_provider" character varying(64) NOT NULL DEFAULT '', "email" character varying(256) NOT NULL DEFAULT '', "deleted" integer NOT NULL DEFAULT '0', CONSTRAINT "IDX_EXTERNAL_AUTH_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_EXTERNAL_AUTH_USER_EMAIL" ON "auth_users" ("email") ;
CREATE INDEX IF NOT EXISTS "IDX_EXTERNAL_AUTH_PROVIDER" ON "auth_users" ("auth_provider") ;
CREATE INDEX IF NOT EXISTS "IDX_EXTERNAL_AUTH_USER_DELETED" ON "auth_users" ("deleted") ;
CREATE INDEX IF NOT EXISTS "IDX_EXTERNAL_AUTH_USER_ID" ON "auth_users" ("userId") ;
CREATE INDEX IF NOT EXISTS "IDX_EXTERNAL_AUTH_USER_UID" ON "auth_users" ("uid") ;
CREATE TABLE IF NOT EXISTS "chess_games" ("id" SERIAL NOT NULL, "mode" character varying(32) NOT NULL, "createdAt" bigint NOT NULL, "rating" bigint NOT NULL, CONSTRAINT "IDX_CHESS_GAME_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_RATING" ON "chess_games" ("rating") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_CREATED_AT" ON "chess_games" ("createdAt") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_MODE" ON "chess_games" ("mode") ;
CREATE TABLE IF NOT EXISTS "chess_games_status" ("id" SERIAL NOT NULL, "gameId" bigint NOT NULL, "finished" integer NOT NULL, "drawn" integer NOT NULL, "winnerId" bigint NOT NULL DEFAULT '0', "updatedAt" bigint NOT NULL DEFAULT '0', CONSTRAINT "IDX_CHESS_GAME_STATUS_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_STATUS_GAMEFINISHED" ON "chess_games_status" ("gameId", "finished") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_STATUS_UPDATED_AT" ON "chess_games_status" ("updatedAt") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_STATUS_WINNER_ID" ON "chess_games_status" ("winnerId") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_STATUS_DRAWN" ON "chess_games_status" ("drawn") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_STATUS_FINISHED" ON "chess_games_status" ("finished") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_STATUS_GAME_ID" ON "chess_games_status" ("gameId") ;
CREATE TABLE IF NOT EXISTS "chess_game_players" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "gameId" bigint NOT NULL, "position" character varying(8) NOT NULL, "resigned" integer NOT NULL DEFAULT '0', CONSTRAINT "IDX_CHESS_GAME_PLAYER_ROWID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_PARTICIPANT" ON "chess_game_players" ("userId", "gameId") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_GAMEID" ON "chess_game_players" ("gameId") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_PLAYER_USERID" ON "chess_game_players" ("userId") ;
CREATE TABLE IF NOT EXISTS "chess_games_finished" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "gameId" bigint NOT NULL, "result" character varying(32) NOT NULL, "reason" character varying(64) NOT NULL, CONSTRAINT "PK_CHESS_GAME_FINISH_REASON" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_FINISH_INFO_USERID" ON "chess_games_finished" ("userId") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_FINISH_INFO_GAMEID" ON "chess_games_finished" ("gameId") ;
CREATE TABLE IF NOT EXISTS "chess_moves" ("id" SERIAL NOT NULL, "gameId" bigint NOT NULL, "by" character varying(8) NOT NULL, "orderNum" bigint NOT NULL, "move" character varying(128) NOT NULL, "result" character varying(256) NOT NULL, "iat" bigint NOT NULL, CONSTRAINT "IDX_CHESS_MOVE_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_CHESS_MOVE_TIMESTAMP" ON "chess_moves" ("iat") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_MOVE_ORDER_NUM" ON "chess_moves" ("orderNum") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_MOVE_MADE_BY" ON "chess_moves" ("by") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_MOVE_GAMEID" ON "chess_moves" ("gameId") ;
CREATE TABLE IF NOT EXISTS "ratings" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "mode" character varying(32) NOT NULL, "value" bigint NOT NULL, CONSTRAINT "IDX_RATING_ENTRY_USER_MODE" UNIQUE ("userId", "mode"), CONSTRAINT "IDX_RATING_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_RATING_ENTRY_VALUE" ON "ratings" ("value") ;
CREATE INDEX IF NOT EXISTS "IDX_RATING_ENTRY_MODE" ON "ratings" ("mode") ;
CREATE INDEX IF NOT EXISTS "IDX_RATING_ENTRY_USERID" ON "ratings" ("userId") ;
CREATE TABLE IF NOT EXISTS "rating_stats" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "mode" character varying(32) NOT NULL, "value" bigint NOT NULL, "period" bigint NOT NULL, CONSTRAINT "IDX_RATING_SHIFT_STAT_PERIOD" UNIQUE ("userId", "mode", "period"), CONSTRAINT "IDX_RATING_SHIFT_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_RATING_SHIFT_STAT_USERID" ON "rating_stats" ("userId") ;
CREATE TABLE IF NOT EXISTS "notification_channels" ("id" SERIAL NOT NULL, "type" character varying(64) NOT NULL, "channelId" character varying(1024) NOT NULL, "mode" character varying(32) NOT NULL, "createdAt" bigint NOT NULL, CONSTRAINT "IDX_NOTIFICATION_CHANNEL_UID" PRIMARY KEY ("id"));
CREATE TABLE IF NOT EXISTS "notification_tokens" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "type" character varying(32) NOT NULL, "value" character varying(2048) NOT NULL, "dev" character varying(1024) NOT NULL DEFAULT '', "platform" character varying(32) NOT NULL DEFAULT '', "updatedAt" bigint NOT NULL DEFAULT '0', CONSTRAINT "IDX_NOTIFICATION_TOKEN_IDX" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_NOTIFICATION_TOKEN_UPDATE" ON "notification_tokens" ("updatedAt") ;
CREATE INDEX IF NOT EXISTS "IDX_NOTIFICATION_TOKEN_DEVICE_FINGERPRINT" ON "notification_tokens" ("dev") ;
CREATE INDEX IF NOT EXISTS "IDX_NOTIFICATION_TOKEN_VALUE" ON "notification_tokens" ("value") ;
CREATE INDEX IF NOT EXISTS "IDX_NOTIFICATION_TOKEN_TYPE" ON "notification_tokens" ("type") ;
CREATE INDEX IF NOT EXISTS "IDX_NOTIFICATION_TOKEN_OWNER" ON "notification_tokens" ("userId") ;
CREATE TABLE IF NOT EXISTS "purchases" ("id" SERIAL NOT NULL, "app_user_id" character varying(128) NOT NULL, "alias" character varying(128), "type" character varying(128) NOT NULL, "purchase_id" character varying(128) NOT NULL, "iat" bigint NOT NULL, "expiry" bigint NOT NULL, "prev_user_id" character varying(128), "prev_user_alias" character varying(128), CONSTRAINT "IDX_INAPP_PURCHASE_UID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_INAPP_PURCHASE_ISSUED_AT" ON "purchases" ("iat") ;
CREATE INDEX IF NOT EXISTS "IDX_INAPP_PURCHASE_TYPE" ON "purchases" ("type") ;
CREATE INDEX IF NOT EXISTS "IDX_INAPP_PURCHASE_USERID" ON "purchases" ("app_user_id") ;
CREATE TABLE IF NOT EXISTS "iap_events_log" ("id" SERIAL NOT NULL, "app_user_id" character varying(128) NOT NULL, "alias" character varying(128), "event_type" character varying(128) NOT NULL, "event_id" character varying(128) NOT NULL, "iat" bigint NOT NULL, CONSTRAINT "IDX_IAP_EVENTLOG_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_IAP_EVENT_LOG_USERID" ON "iap_events_log" ("app_user_id") ;
CREATE TABLE IF NOT EXISTS "iap_transfers" ("id" SERIAL NOT NULL, "from_user_id" character varying(128) NOT NULL, "to_user_id" character varying(128) NOT NULL, "resolved_to_user_id" character varying(128) NOT NULL DEFAULT '', "purchase_id" character varying(128) NOT NULL, "exec" bigint NOT NULL DEFAULT '0', "iat" bigint NOT NULL, CONSTRAINT "IDX_IAP_TRANSFER_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_IAP_TRANSFER_EXECUTION_TRIGGER" ON "iap_transfers" ("exec") ;
CREATE INDEX IF NOT EXISTS "IDX_IAP_TRANSFER_RESOLVED" ON "iap_transfers" ("resolved_to_user_id") ;
CREATE INDEX IF NOT EXISTS "IDX_IAP_TRANSFER_TO" ON "iap_transfers" ("to_user_id") ;
CREATE INDEX IF NOT EXISTS "IDX_IAP_TRANSFER_FROM" ON "iap_transfers" ("from_user_id") ;
CREATE TABLE IF NOT EXISTS "chess_game_invites" ("id" SERIAL NOT NULL, "issuer" bigint NOT NULL, "playside" character varying(8) NOT NULL, "iat" bigint NOT NULL, "mode" character varying(32) NOT NULL, "recipient" bigint NOT NULL DEFAULT '0', "accepted_by" bigint, "rejected_by" bigint, "gameId" bigint, CONSTRAINT "PK_CHESS_GAME_INVITE_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_INVITE_IAT" ON "chess_game_invites" ("iat") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_INVITE_RECIPIENT" ON "chess_game_invites" ("recipient") ;
CREATE INDEX IF NOT EXISTS "IDX_CHESS_GAME_INVITE_ISSUER" ON "chess_game_invites" ("issuer") ;
CREATE TABLE IF NOT EXISTS "desks" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "desk_id" character varying(128) NOT NULL, "wins" bigint NOT NULL, "active" integer NOT NULL, CONSTRAINT "PK_PLAYER_DESK" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_ACTIVE_DESK" ON "desks" ("active") ;
CREATE INDEX IF NOT EXISTS "IDX_DESK_ID" ON "desks" ("desk_id") ;
CREATE INDEX IF NOT EXISTS "IDX_DESK_USER_ID" ON "desks" ("userId") ;
CREATE TABLE IF NOT EXISTS "user_reports" ("id" SERIAL NOT NULL, "from" bigint NOT NULL, "type" character varying(64) NOT NULL, "subject" character varying(256) NOT NULL, "subject_id" bigint NOT NULL, "message" text NOT NULL, "meta" character varying(4096) NOT NULL DEFAULT '', "iat" bigint NOT NULL, "tags" character varying(1024) NOT NULL DEFAULT '', CONSTRAINT "PK_USER_REPORT_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_USER_REPORT_ISSUED_AT" ON "user_reports" ("iat") ;
CREATE INDEX IF NOT EXISTS "IDX_USER_REPORT_SUBJECT_ID" ON "user_reports" ("subject_id") ;
CREATE INDEX IF NOT EXISTS "IDX_USER_REPORT_SUBJECT" ON "user_reports" ("subject") ;
CREATE INDEX IF NOT EXISTS "IDX_USER_REPORT_TYPE" ON "user_reports" ("type") ;
CREATE INDEX IF NOT EXISTS "IDX_USER_REPORT_ISSUER" ON "user_reports" ("from") ;
CREATE TABLE IF NOT EXISTS "app_notifications" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "subject_id" bigint NOT NULL DEFAULT '0', "type" character varying(128) NOT NULL, "iat" bigint NOT NULL, "data" text NOT NULL, CONSTRAINT "PK_APP_NOTIFICATION_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_APP_NOTIFICATION_RECEIVER_IAT" ON "app_notifications" ("userId", "iat") ;
CREATE INDEX IF NOT EXISTS "IDX_APP_NOTIFICATION_RECEIVER_MESSAGE_TYPE" ON "app_notifications" ("userId", "type") ;
CREATE INDEX IF NOT EXISTS "IDX_APP_NOTIFICATION_RECEIVER_SUBJECT" ON "app_notifications" ("userId", "type", "subject_id") ;
CREATE INDEX IF NOT EXISTS "IDX_APP_NOTIFICATION_RECEIVER_ID" ON "app_notifications" ("userId") ;
CREATE TABLE IF NOT EXISTS "metrics" ("id" SERIAL NOT NULL, "type" character varying(512) NOT NULL, "subject" character varying(512) NOT NULL, "value" bigint NOT NULL DEFAULT '0', "period" bigint NOT NULL, CONSTRAINT "UNIQUE_METRICS_TYPE_SUBJECT_PERIOD" UNIQUE ("type", "subject", "period"), CONSTRAINT "PK_METRICS_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_METRICS_TYPE_PERIODIC" ON "metrics" ("type", "period") ;
CREATE TABLE IF NOT EXISTS "achievements" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "achievement_id" bigint NOT NULL, "value" bigint NOT NULL, "goal" bigint NOT NULL, "unlocked" integer NOT NULL, "updatedAt" bigint NOT NULL DEFAULT '1742463247746', CONSTRAINT "UQ_USER_ACHIEVEMENT_GOAL" UNIQUE ("userId", "achievement_id", "goal"), CONSTRAINT "PK_ACHIEVEMENT_PROGRESS_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_ACHIEVEMENT_OWNER" ON "achievements" ("userId") ;
CREATE TABLE IF NOT EXISTS "chat_rooms" ("id" SERIAL NOT NULL, "createdBy" bigint NOT NULL, "createdAt" bigint NOT NULL, "updatedAt" bigint NOT NULL, CONSTRAINT "PK_CHATROOM_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_CHATROOM_LAST_MESSAGE_DATETIME" ON "chat_rooms" ("updatedAt") ;
CREATE INDEX IF NOT EXISTS "IDX_CHATROOM_CREATE_DATETIME" ON "chat_rooms" ("createdAt") ;
CREATE INDEX IF NOT EXISTS "IDX_CHATROOM_CREATOR" ON "chat_rooms" ("createdBy") ;
CREATE TABLE IF NOT EXISTS "chat_members" ("id" SERIAL NOT NULL, "roomId" bigint NOT NULL, "userId" bigint NOT NULL, "joinedAt" bigint NOT NULL, "lastSeenMessageId" bigint NOT NULL DEFAULT '0', "blocked" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_CHATMEMBER_ENTRY_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_CHATMEMBER_BLOCKED" ON "chat_members" ("blocked") ;
CREATE INDEX IF NOT EXISTS "IDX_CHATMEMBER_JOINED_DATETIME" ON "chat_members" ("joinedAt") ;
CREATE INDEX IF NOT EXISTS "IDX_CHATMEMBER_ROOM_ID" ON "chat_members" ("roomId") ;
CREATE INDEX IF NOT EXISTS "IDX_CHATMEMBER_USERID" ON "chat_members" ("userId") ;
CREATE TABLE IF NOT EXISTS "chat_messages" ("id" SERIAL NOT NULL, "chatId" bigint NOT NULL, "from" bigint NOT NULL, "iat" bigint NOT NULL, "content" text NOT NULL, CONSTRAINT "PK_CHAT_MESSAGE_ID" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_CHAT_MESSAGE_SENT_DATETIME" ON "chat_messages" ("iat") ;
CREATE INDEX IF NOT EXISTS "IDX_CHAT_MESSAGE_AUTHOR" ON "chat_messages" ("from") ;
CREATE INDEX IF NOT EXISTS "IDX_CHAT_MESSAGE_CHATID" ON "chat_messages" ("chatId") ;
CREATE TABLE IF NOT EXISTS "recurring_notifications" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, "handler" character varying(64) NOT NULL, "last_run" bigint NOT NULL, "relative_tz_offset" integer NOT NULL, CONSTRAINT "UNIQUE_NOTIFICATION_RECV_HANDLER" UNIQUE ("userId", "handler"), CONSTRAINT "PK_RECURRING_NOTIFICATION_STATUS_IDX" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_NOTIFICATION_LAST_RUN" ON "recurring_notifications" ("last_run") ;
CREATE INDEX IF NOT EXISTS "IDX_NOTIFICATION_TOKEN_RECEIVER" ON "recurring_notifications" ("userId") ;
CREATE TABLE IF NOT EXISTS "user_restrictions" ("id" SERIAL NOT NULL, "type" character varying(32) NOT NULL, "applied_to" character varying(16) NOT NULL, "target" character varying(64) NOT NULL, "iat" bigint NOT NULL, "expiry" bigint NOT NULL, "issued_by" character varying(64) NOT NULL, CONSTRAINT "UQ_USER_RESTRICTION_TAGET_TYPE" UNIQUE ("type", "applied_to", "target"), CONSTRAINT "PK_USER_RESTRICTION_ENTRY" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_USER_RESTRICTION_EXPIRY" ON "user_restrictions" ("expiry") ;
CREATE INDEX IF NOT EXISTS "IDX_USER_RESTRICTION_ISSUED_AT" ON "user_restrictions" ("iat") ;
CREATE TABLE IF NOT EXISTS "restriction_initiators" ("id" SERIAL NOT NULL, "userId" bigint NOT NULL, CONSTRAINT "PK_USER_RESTRICTION_INITIATOR" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "IDX_USER_RESTRICTION_INITIATOR_USERID" ON "restriction_initiators" ("userId") ;
CREATE INDEX IF NOT EXISTS "IDX_USER_RESTRICTION_INITIATOR_USERID" ON "restriction_initiators" ("userId") ;
CREATE TABLE IF NOT EXISTS admins (
                                      id SERIAL CONSTRAINT IDX_ADMIN_ENTRY_ID PRIMARY KEY,
                                      username VARCHAR(100) NOT NULL UNIQUE,
                                      password_hash VARCHAR(255) NOT NULL,
                                      options JSONB DEFAULT '{}'::jsonb,
                                      role VARCHAR(50) NOT NULL DEFAULT 'VIEWER' CHECK (role IN ('VIEWER', 'EDITOR', 'ADMIN')),
                                      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                                      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "IDX_ADMIN_CREATED_AT" ON "admins" ("created_at");
CREATE INDEX IF NOT EXISTS "IDX_ADMIN_ROLE" ON "admins" ("role");

CREATE TABLE IF NOT EXISTS admin_events_log (
                                                id SERIAL CONSTRAINT PK_ADMIN_EVENTS_LOG_ID PRIMARY KEY,
                                                admin_id INTEGER NOT NULL,
                                                type VARCHAR(255) NOT NULL,
                                                event JSONB NOT NULL DEFAULT '{}'::jsonb,
                                                ip INET NOT NULL,
                                                browser TEXT NOT NULL,
                                                created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "IDX_ADMIN_EVENTS_LOG_ADMIN_ID" ON "admin_events_log" ("admin_id");
