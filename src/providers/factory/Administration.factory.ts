import { DatabaseEntityFactory } from "./common/DatabaseEntity.factory";
import {DbUser} from "../../model/db/User.dbmodel";
import {createJWTAuthToken} from "../guards/JWTAuth.provider";
import {AdminEventsLog, DbAdmin} from "../../model/db/Admin.dbmodel";
import crypto from 'crypto';
import {DbAppMetrics} from "../../model/db/Metrics.dbmodel";
export class AdministrationFactory extends DatabaseEntityFactory {
    constructor(){
        super([DbUser,DbAdmin,AdminEventsLog,DbAppMetrics])
    }
    async setLog(adminId: number, type: string, event: any, ip: string = 'unknown', browser: string = 'unknown') {
        try {
            const logEntry = new AdminEventsLog();
            logEntry.adminId = adminId;
            logEntry.type = type || 'UNKNOWN';
            logEntry.event = event;
            logEntry.ip = ip;
            logEntry.browser = browser;
            logEntry.createdAt = new Date();

            await this.db.save(AdminEventsLog, logEntry);

            console.log(`Лог записан: ${type}`);
        } catch (error) {
            console.error("Ошибка записи лога администратора:", error);
        }
    }



    async getProfilesByIds(profileIds: number[], withDetails: boolean = false) {
        const ids = profileIds.map((id, index) => `$${index + 1}`).join(', ');
        return await this.db.query(`SELECT * FROM profiles WHERE id IN (${ids})`, profileIds);
    }
    async getCountUserOnline() {
        return await this.db.count(DbUser,{where: {isOnline: true}})
    }
    async authAdmin(username: string, password: string) {
        console.log("",);

        const admin = await this.db.getOne(DbAdmin, { where: { username } });

        if (!admin) {
            throw new Error('Invalid username or password');
        }
        const passwordHash = crypto.createHash('sha256').update(password).digest('hex');

        if (admin.passwordHash !== passwordHash) {
            throw new Error('Invalid username or password');
        }

        const token = createJWTAuthToken(admin.id.toString());

        return { role: admin.role, token };
        try {  } catch (error) {

            throw new Error('Authorization error');
        }
    }
    async findGameById(id: number) {
        if (!id) {
            throw new Error("Не указан ID партии");
        }

        const result = await this.db.query(`
            SELECT
                cg."id",
                cg."mode",
                cg."createdAt",
                cgs."finished",
                cgs."drawn",
                cgs."winnerId",
                cgs."updatedAt",
                json_agg(DISTINCT jsonb_build_object(
                        'userId', cgp."userId",
                        'position', cgp."position",
                        'resigned', cgp."resigned"
                                  )) AS players,
                json_agg(jsonb_build_object(
                                 'orderNum', cm."orderNum",
                                 'by', cm."by",
                                 'move', cm."move",
                                 'result', cm."result",
                                 'iat', cm."iat"
                         ) ORDER BY cm."orderNum") AS moveHistory,
                json_agg(DISTINCT jsonb_build_object(
                        'userId', cgf."userId",
                        'result', cgf."result",
                        'reason', cgf."reason"
                                  )) AS finishedInfo,
                cgs."finished",
                cgs."winnerId",
                cgs."drawn",
                cgs."updatedAt"
            FROM chess_games cg
                     LEFT JOIN chess_game_players cgp ON cg."id" = cgp."gameId"
                     LEFT JOIN chess_moves cm ON cg."id" = cm."gameId"
                     LEFT JOIN chess_games_status cgs ON cg."id" = cgs."gameId"
                     LEFT JOIN chess_games_finished cgf ON cg."id" = cgf."gameId"
            WHERE cg."id" = $1
            GROUP BY
                cg."id",
                cgs."finished",
                cgs."winnerId",
                cgs."drawn",
                cgs."updatedAt"
            LIMIT 1;
        `, [id]);

        return result.length ? result[0] : null;
    }




    async getAdminEventLogs(skip: number, limit: number) {
        return await this.db.getRepository(AdminEventsLog)
            .createQueryBuilder("log")
            .orderBy("log.createdAt", "DESC")
            .skip(skip)
            .take(limit)
            .getMany();
    }
    async getMetrics(
        periodStart: number = Date.now() - 10 * 24 * 60 * 60 * 1000,
        periodEnd: number = Date.now()
    ) {
        const query = this.db.getRepository(DbAppMetrics)
            .createQueryBuilder("metrics")
            .where('metrics.period BETWEEN :start AND :end', { start: periodStart, end: periodEnd });


        return await query.getMany();
    }




    async countGamesPlayed(days: number = 7): Promise<{ modes: Record<string, number[]> }> {
        const timestampNDaysAgo = Date.now() - days * 86400000;

        const result = await this.db.query(
            `
                WITH date_series AS (
                    SELECT generate_series(
                                   date_trunc('day', to_timestamp(($1::bigint) / 1000) AT TIME ZONE 'UTC')::timestamp,
                                   date_trunc('day', NOW() AT TIME ZONE 'UTC')::timestamp,
                                   interval '1 day'
                           ) AS day_ts
                )
                SELECT
                    to_char(ds.day_ts, 'YYYY-MM-DD') AS date,
                    cg.mode AS mode,
                    COUNT(DISTINCT cf."gameId")::int AS games_count
                FROM date_series ds
                         JOIN chess_games_finished cf
                              ON cf."gameId" IN (SELECT DISTINCT "gameId" FROM chess_games_finished)
                         JOIN chess_games cg
                              ON cf."gameId" = cg."id"
                                  AND to_timestamp(cg."createdAt" / 1000) >= ds.day_ts
                                  AND to_timestamp(cg."createdAt" / 1000) < ds.day_ts + interval '1 day'
                WHERE cg.mode IS NOT NULL
                GROUP BY date, mode
                ORDER BY date DESC;
            `,
            [timestampNDaysAgo]
        );

        const dates = Array.from({ length: days }, (_, i) => {
            const date = new Date(timestampNDaysAgo + i * 86400000+86400000);
            return date.toISOString().split("T")[0];
        });
        const modeStats: Record<string, number[]> = {};

        for (const row of result) {
            if (!modeStats[row.mode]) {
                modeStats[row.mode] = new Array(days).fill(0);
            }
        }
        for (const row of result) {
            const dateIndex = dates.indexOf(row.date);

            if (dateIndex !== -1) {
                modeStats[row.mode][dateIndex] = row.games_count;
            }
        }
        return { modes: modeStats };
    }




    async getProfilesList(skip: number = 0, limit: number = 20, sort: string = 'displayName', order: string = 'ASC') {
        const allowedSortFields = ['displayName', 'createdAt', 'friend_count', 'game_count'];
        const allowedOrderValues = ['ASC', 'DESC'];

        if (!allowedSortFields.includes(sort)) {
            sort = 'displayName';
        }
        if (!allowedOrderValues.includes(order.toUpperCase())) {
            order = 'ASC';
        }

        const query = `
            SELECT
                p."id",
                p."userId",
                p."displayName",
                p."bio",
                p."avatar",
                p."country",
                p."hidden",
                u."createdAt",
                u."lastOnline",
                u."isOnline",
                COALESCE(friends.friend_count, 0) AS friend_count,
                COALESCE(games.game_count, 0) AS game_count,
                COALESCE(unfinished_games.unfinished_games_count, 0) AS unfinished_games_count,
                COALESCE(desks.desk_list, '[]'::jsonb) AS desk_list,
                COALESCE(ratings.rating_list, '[]'::jsonb) AS rating_list
            FROM profiles p
                     LEFT JOIN users u ON p."userId" = u.id
                     LEFT JOIN (
                SELECT
                    sub.uid,
                    COUNT(*) AS friend_count
                FROM (
                         SELECT fs."userId" AS uid FROM friendships fs WHERE fs."userId" IS NOT NULL
                         UNION ALL
                         SELECT fs."with" AS uid FROM friendships fs WHERE fs."with" IS NOT NULL
                     ) AS sub
                GROUP BY sub.uid
            ) friends ON p."userId" = friends.uid
                     LEFT JOIN (
                SELECT cg."userId", COUNT(*) AS game_count
                FROM chess_games_finished cg
                GROUP BY cg."userId"
            ) games ON p."userId" = games."userId"
                     LEFT JOIN (
                SELECT cgp."userId", COUNT(*) AS unfinished_games_count
                FROM chess_game_players cgp
                         JOIN chess_games_status cgs ON cgp."gameId" = cgs."gameId"
                WHERE cgs."finished" = 0
                GROUP BY cgp."userId"
            ) unfinished_games ON p."userId" = unfinished_games."userId"
                     LEFT JOIN (
                SELECT d."userId",
                       jsonb_agg(jsonb_build_object(
                               'desk_id', d."desk_id",
                               'wins', d."wins",
                               'active', d."active"
                                 )) AS desk_list
                FROM desks d
                GROUP BY d."userId"
            ) desks ON p."userId" = desks."userId"
                     LEFT JOIN (
                SELECT r."userId",
                       jsonb_agg(jsonb_build_object(
                               'mode', r."mode",
                               'value', r."value"
                                 )) AS rating_list
                FROM ratings r
                GROUP BY r."userId"
            ) ratings ON p."userId" = ratings."userId"
            ORDER BY "${sort}" ${order}
            LIMIT $1 OFFSET $2;
        `;

        return await this.db.query(query, [limit, skip]);
    }



    async findProfiles(querystring: string,limit=50) {
        const searchTerms = querystring
            .split(/[\s,]+/)
            .map(term => term.trim())
            .filter(term => term.length > 0);

        if (searchTerms.length === 0) {
            return [];
        }


        const numericTerms = searchTerms.filter(term => /^\d+$/.test(term));
        const textTerms = searchTerms.filter(term => !/^\d+$/.test(term));

        let conditions: string[] = [];
        let values: any[] = [];
        let paramIndex = 1;

        if (numericTerms.length > 0) {
            conditions.push(`p."userId" = ANY($${paramIndex})`);
            values.push(numericTerms.map(Number));
            paramIndex++;
        }

        if (textTerms.length > 0) {
            const textConditions = textTerms.map(() => `p."displayName" ILIKE $${paramIndex++}`).join(' OR ');
            conditions.push(`(${textConditions})`);
            values.push(...textTerms.map(term => `%${term}%`));
        }

        if (conditions.length === 0) {
            return [];
        }

        const query = `
            SELECT
                p."id",
                p."userId",
                p."displayName",
                p."bio",
                p."avatar",
                p."country",
                p."hidden",
                u."createdAt",
                u."lastOnline",
                u."isOnline",
                COALESCE(friends.friend_count, 0) AS friend_count,
                COALESCE(games.game_count, 0) AS game_count,
                COALESCE(unfinished_games.unfinished_games_count, 0) AS unfinished_games_count,
                COALESCE(desks.desk_list, '[]'::jsonb) AS desk_list,
                COALESCE(ratings.rating_list, '[]'::jsonb) AS rating_list,
                COALESCE(bans.ban_list, '[]'::jsonb) AS ban_list,
                -- Добавляем получение списка всех завершенных игр
                COALESCE(finished_games.finished_games_list, '[]'::jsonb) AS finished_games_list

            FROM profiles p
                     LEFT JOIN users u ON p."userId" = u.id

                     LEFT JOIN (
                SELECT
                    sub.uid,
                    COUNT(*) AS friend_count
                FROM (
                         SELECT fs."userId" AS uid FROM friendships fs WHERE fs."userId" IS NOT NULL
                         UNION ALL
                         SELECT fs."with" AS uid FROM friendships fs WHERE fs."with" IS NOT NULL
                     ) AS sub
                GROUP BY sub.uid
            ) friends ON p."userId" = friends.uid

                     LEFT JOIN (
                SELECT cg."userId", COUNT(*) AS game_count
                FROM chess_games_finished cg
                GROUP BY cg."userId"
            ) games ON p."userId" = games."userId"

                     LEFT JOIN (
                SELECT cgp."userId", COUNT(*) AS unfinished_games_count
                FROM chess_game_players cgp
                         JOIN chess_games_status cgs ON cgp."gameId" = cgs."gameId"
                WHERE cgs."finished" = 0
                GROUP BY cgp."userId"
            ) unfinished_games ON p."userId" = unfinished_games."userId"

                     LEFT JOIN (
                SELECT d."userId",
                       jsonb_agg(jsonb_build_object(
                               'desk_id', d."desk_id",
                               'wins', d."wins",
                               'active', d."active"
                                 )) AS desk_list
                FROM desks d
                GROUP BY d."userId"
            ) desks ON p."userId" = desks."userId"

                     LEFT JOIN (
                SELECT r."userId",
                       jsonb_agg(jsonb_build_object(
                               'mode', r."mode",
                               'value', r."value"
                                 )) AS rating_list
                FROM ratings r
                GROUP BY r."userId"
            ) ratings ON p."userId" = ratings."userId"

                     LEFT JOIN (
                SELECT ur."applied_to",
                       jsonb_agg(jsonb_build_object(
                               'id', ur."id",
                               'type', ur."type",
                               'target', ur."target",
                               'iat', ur."iat",
                               'expiry', ur."expiry",
                               'issued_by', ur."issued_by"
                                 )) AS ban_list
                FROM user_restrictions ur
                WHERE ur."type" = 'user_id'
                GROUP BY ur."applied_to"
            ) bans ON p."userId"::text = bans."applied_to"

                     LEFT JOIN (
                SELECT
                    cg."userId",
                    jsonb_agg(jsonb_build_object(
                            'id', cg."id",        
                            'gameId', cg."gameId",
                            'result', cg."result",
                            'reason', cg."reason",
                            'mode', cg2."mode",
                            'createdAt', cg2."createdAt"
                              )) AS finished_games_list
                FROM chess_games_finished cg
                LEFT JOIN chess_games cg2 ON cg."gameId" = cg2."id"
                GROUP BY cg."userId"
            ) finished_games ON p."userId" = finished_games."userId"

            WHERE ${conditions.join(' OR ')}
            ORDER BY p."displayName" ASC
            LIMIT ${limit};
        `;

        return await this.db.query(query, values);


    }


    async editProfile(userId: number, updateData: Record<string, any>) {
        if (!userId) {
            throw new Error("userId not specified");
        }

        const filteredData = Object.fromEntries(
            Object.entries(updateData).filter(([_, value]) => value !== undefined && value !== null)
        );

        const keys = Object.keys(filteredData);
        const values = Object.values(filteredData);

        if (keys.length === 0) {
            throw new Error("not found data");
        }

        const setQuery = keys.map((key, index) => `"${key}" = $${index + 1}`).join(', ');

        const result = await this.db.query(
            `UPDATE profiles SET ${setQuery} WHERE "userId" = ${userId} RETURNING *`,
            values
        );

        return result.length > 0 ? result[0] : null;
    }


    async listReports({
                          limit = 20,
                          offset = 0,
                          sortBy = 'iat',
                          sortOrder = 'DESC',
                          startDate,
                          endDate
                      }: {
        limit?: number;
        offset?: number;
        sortBy?: string;
        sortOrder?: 'ASC' | 'DESC';
        startDate?: string;
        endDate?: string;
    }) {
        const allowedSortFields = ['id', 'from', 'type', 'subject', 'subject_id', 'iat'];
        if (!allowedSortFields.includes(sortBy)) {
            throw new Error(`Invalid sortBy field: ${sortBy}`);
        }

        const safeSortBy = `"${sortBy}"`;

        const conditions: string[] = [];
        const params: any[] = [];

        if (startDate) {
            const ts = new Date(startDate).getTime();
            conditions.push(`"iat" >= $${params.length + 1}`);
            params.push(ts);
        }

        if (endDate) {
            const ts = new Date(endDate).getTime();
            conditions.push(`"iat" <= $${params.length + 1}`);
            params.push(ts);
        }

        const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

        const limitIndex = params.length + 1;
        const offsetIndex = params.length + 2;
        params.push(limit, offset);

        const query = `
            SELECT * FROM user_reports
                              ${whereClause}
            ORDER BY ${safeSortBy} ${sortOrder}
            LIMIT $${limitIndex} OFFSET $${offsetIndex}
        `;

        const countQuery = `
            SELECT COUNT(*) FROM user_reports
                                     ${whereClause}
        `;

        const [dataResult, countResult] = await Promise.all([
            this.db.query(query, params),
            this.db.query(countQuery, params.slice(0, params.length - 2))
        ]);

        const total = parseInt(countResult[0].count, 10);

        return {
            data: dataResult,
            total,
            page: Math.floor(offset / limit) + 1,
            limit,
            sortBy,
            sortOrder
        };
    }





    async editReport(reportId: number, updateData: Record<string, any>) {
        if (!reportId) {
            throw new Error("ID ????77");
        }

        const filteredData = Object.fromEntries(
            Object.entries(updateData).filter(([_, value]) => value !== undefined && value !== null)
        );

        const keys = Object.keys(filteredData);
        const values = Object.values(filteredData);

        if (keys.length === 0) {
            throw new Error("editReport луны тще ащгтв");
        }

        const setQuery = keys.map((key, index) => `"${key}" = $${index + 1}`).join(', ');

        values.push(reportId);

        return await this.db.query(
            `UPDATE user_reports SET ${setQuery} WHERE id = $${values.length} RETURNING *`,
            values
        );

    }


    async deleteReport(reportId: number) {
        return await this.db.query("DELETE FROM user_reports WHERE id = $1", [reportId]);
    }

    async listFinishedGames(userId: number, limit: number, page: number, includePrivate: boolean, gameTypes: string[]) {
        const offset = page * limit;
        const typesFilter = gameTypes.length > 0 ? `AND game_type IN (${gameTypes.map((_, i) => `$${i + 3}`).join(', ')})` : "";
        const params = [userId, limit, ...gameTypes];

        return await this.db.query(`SELECT * FROM games WHERE user_id = $1 AND status = 'finished' ${typesFilter} LIMIT $2 OFFSET $3`, params);
    }

    async getTotalFinishedGames(userId: number, includePrivate: boolean, gameTypes: string[]) {
        const typesFilter = gameTypes.length > 0 ? `AND game_type IN (${gameTypes.map((_, i) => `$${i + 2}`).join(', ')})` : "";
        const params = [userId, ...gameTypes];

        return await this.db.query(`SELECT COUNT(*) FROM games WHERE user_id = $1 AND status = 'finished' ${typesFilter}`, params);

    }
}