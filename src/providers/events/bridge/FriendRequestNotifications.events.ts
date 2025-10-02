import {
    IFriendAcceptedNotification,
    IFriendRequestNotification
} from "../../../types/model/notifications/FriendRequestNotification.model";
import { AppNotificationInternalMessage, AppNotificationsMessaging } from "../AppNotifications.events";
import { FriendRequestsMessaging, FriendResponsesMessaging } from "../FriendRequests.events";


const freq = new FriendRequestsMessaging(),
    fres = new FriendResponsesMessaging(),
    notifications = new AppNotificationsMessaging()

freq.subscribe(async (msg) => {

    const n : AppNotificationInternalMessage<IFriendRequestNotification> = {
        type: 'friend_request',
        action: 'create',
        subject_id: msg.from,
        iat: Date.now(),
        userId: msg.to,
        data: {
            from: msg.fromProfile,
            accepted: false,
            rejected: false
        }
    }

    notifications.send(n)

})

fres.subscribe(async msg => {

    const n : AppNotificationInternalMessage<IFriendRequestNotification> = {
        type: 'friend_request',
        action: 'update',
        subject_id: msg.fromProfile.userId,
        iat: Date.now(),
        userId: msg.by,
        data: {
            from: msg.fromProfile,
            accepted: msg.action == 'accept',
            rejected: msg.action == 'reject' || msg.action == 'remove'
        }
    }

    notifications.send(n)

    if (msg.action == 'accept'){
        const n_f:AppNotificationInternalMessage<IFriendAcceptedNotification> = {
            type:'friend_accepted',
            action:'create',
            subject_id:msg.byProfile.userId,
            iat:Date.now(),
            userId:msg.fromProfile.userId,
            data:{
                from:msg.byProfile
            }
        }
        notifications.send(n_f)
    }

})