import { IGameInviteNotification } from "../../../types/model/notifications/GameInviteNotification.model";
import { AppNotificationInternalMessage, AppNotificationsMessaging } from "../AppNotifications.events";
import { GameInvitesMessaging } from "../GameInvites.events";


const invites = new GameInvitesMessaging(),
    notifications = new AppNotificationsMessaging()


invites.subscribe(async msg => {

    const n : AppNotificationInternalMessage<IGameInviteNotification> = {
        type: 'game_invite',
        action: msg.action == 'create' ? 'create' : 'update',
        subject_id: msg.fromProfile.userId,
        iat: Date.now(),
        userId: msg.to,
        data: {
            from: msg.fromProfile,
            to: msg.to,
            token: msg.token,
            accepted: msg.action == 'accept' ? true : false,
            rejected: msg.action == 'reject' ? true : false
        }
    }

    notifications.send(n)

})