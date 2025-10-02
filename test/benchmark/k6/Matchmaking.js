import http from 'k6/http';

import { check, sleep } from 'k6'
import ws from 'k6/ws'

export const options = {
    
    scenarios: {
        one_time_parallel: {
            executor: 'per-vu-iterations', // Each VU runs a fixed number of iterations
            maxDuration: '2m', // Optional timeout (prevents slow VUs from running forever)
        },
    },
    userAgent: `x-chess-android/1.0 (Build ${
        __ENV.MIN_SUPPORTED_BUILD_ANDROID || '1000'
        }; Pixel 9 Pro; Android 15) WiFi`

}

const host = __ENV.HOST || 'http://localhost:4180';
const wsHost = __ENV.WS_HOST || 'ws://localhost:4184/ws';

function gameFlow(token) {

    const authHeaders = {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    }

    const newGameRequest = http.get(host+'/mm/find_game', authHeaders);

    check(newGameRequest, {
        'Response /mm/find_game is 200': (r) => r.status === 200,
    });

    const gameId = newGameRequest.json('gameId');

    check(gameId, {
        'gameId is not empty': (r) => typeof(r) == 'number'
    });

    let boardRequest = http.get(host+'/game/board?gameId='+gameId, authHeaders);

    check(boardRequest, {
        'Response /game/board is 200': (r) => r.status === 200,
    });

    let playside = boardRequest.json('playside'),
        moves = boardRequest.json('moves');

    check(playside, {
        'playside is "w" or "b"': (mv) => mv == 'w' || mv == 'b'
    });

    if(playside == 'w')
        procMovesFlow(gameId, moves, token)

    let gameFinished = false;

    let sock;

    ws.connect(wsHost, {}, (socket) => {

        sock = socket;

        socket.send(JSON.stringify({ type: 'auth', token }))

        socket.on('message', (msg) => {

            const data = JSON.parse(msg);

            if(data.type == 'event') {

                const event_type = data.body.type,
                    event_id = data.id

                switch(event_type) {

                    case 'move':

                        const by = data.body.data.by,
                            moves = data.body.data.moves

                        if(by != playside && moves.length) procMovesFlow(gameId, moves, token)
                        break;

                    case 'game_finished':
                        
                        gameFinished = true;
                        socket.close();
                        break;

                }

                socket.send(JSON.stringify({ type: 'ack', id: event_id }))

            }

        })

    })

    while(!gameFinished) {

        sleep(0.1)

    }

    sock.close();

}

function procMovesFlow(gameId, moves, token) {

    if(moves.length == 0) return;

    const move = moves[Math.floor(Math.random() * moves.length)]

    const authHeaders = {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    }

    sleep(0.2) // simulate user thinking

    const moveRequest = http.post(host+'/game/move', {
        gameId: gameId,
        move: move
    }, authHeaders);

    check(moveRequest, {
        'Response /game/move is 200 or 412': (r) => r.status === 200 || r.status === 412,
    });

}

export default function(){

    const authRequest = http.post(host+'/auth/guest');
    
    const token = authRequest.json('accessToken');

    gameFlow(token);

}