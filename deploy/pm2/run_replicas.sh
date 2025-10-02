#!/bin/bash

pm2 start npm --name=chess-notifier -- run start:notifier
pm2 start npm --name=chess-activity -- run start:activity
pm2 start npm --name=chess-iap -- run start:purchases name=chess-iap

pm2 start npm --name=chess-api -- start name=chess port=4180
pm2 start npm --name=chess-api -- start name=chess port=4181
pm2 start npm --name=chess-api -- start name=chess port=4182

pm2 start npm --name=chess-ws -- run start:ws name=chess-ws port=4184
pm2 start npm --name=chess-ws -- run start:ws name=chess-ws port=4186
pm2 start npm --name=chess-ws -- run start:ws name=chess-ws port=4188

pm2 start npm --name=chess-wsdoc -- run start:wsdoc

pm2 start npm --name=chess-metrics -- run start:metrics

pm2 start npm --name=chess-achievements -- run start:achievements

pm2 start npm --name=chess-mmqueue -- run start:mmqueue name=chess-mmqueue

pm2 start npm --name=chess-push -- run start:push name=chess-push-scheduler
pm2 start npm --name=chess-lb -- run start:lb name=chess-lbcomposer
pm2 start npm --name=chess-logger -- run start:logger
pm2 start npm --name=chess-admin -- run start:admin

