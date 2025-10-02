import http from 'k6/http';

import { check } from 'k6'

export const options = {

    duration: '1m',
    userAgent: `x-chess-android/1.0 (Build ${
        __ENV.MIN_SUPPORTED_BUILD_ANDROID || '1000'
        }; Pixel 9 Pro; Android 15) WiFi`

}

const host = __ENV.HOST || 'http://localhost:4180';

function restFlow(token) {

    const authHeaders = {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    }

    const profileRequest = http.get(host+'/user/profile/my', authHeaders);

    check(profileRequest, {
        'Response /user/profile/my is 200': (r) => r.status === 200,
    });

    const batchRequests = [
        '/user/profile/settings',
        '/notifications/new?after=0',
        '/rating/board/weekly',
        '/achievements/config',
        '/rating/stats?from=0',
        '/game/list_active',
        '/game/list_finished?page=0&limit=5',
        '/game_stats/summary?type=all',
        '/game_stats/summary?type=w',
        '/game_stats/summary?type=b',
        '/achievements/list',
        '/friendship/list?page=0&limit=5',
        '/desks/current',
        '/chat/unseen',
    ]

    const afterLoginRequests = http.batch(
        batchRequests.map((url) => ['GET', host+url, null, authHeaders])
    )

    afterLoginRequests.forEach((res, index) => {
        check(res, { [`Response ${batchRequests[index]} is 200`]: (r) => r.status === 200 });
    });

}

export default function(){

    const authRequest = http.post(host+'/auth/guest');

    const token = authRequest.json('accessToken');

    check(authRequest, {
        'Response /auth/guest is 200': (r) => r.status === 200,
    });

    restFlow(token);

}