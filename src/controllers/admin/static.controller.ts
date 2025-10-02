import {Body, Controller, Delete, Get, HttpException, HttpStatus, Post, Put, Req, Res, UseGuards} from '@nestjs/common';
import {Request, Response} from 'express';
import {join} from 'path';
import {ProfileDataProvider} from "../../providers/ProfileData.provider";
import {UserReportsProvider} from "../../providers/UserReports.provider";
import {AdministrativeProvider} from "../../providers/AdministrativeProvider";
import jwt from 'jsonwebtoken';
import {UserRestrictionsProvider} from "../../providers/UserRestrictions.provider";
import { createJWTAuthToken, UseJWT } from '../../providers/guards/JWTAuth.provider';
import { AuthRouteParams } from '../../types/auth/JWTAuth.types';
import {ENV_CONFIG_IGNORED_KEYS} from "../../constants/EnvConfig.constants";
import { Query } from '@nestjs/common';

@Controller()
export class StaticFileController {
    private readonly angularDistPath = join(process.cwd(), 'dist', 'ui', 'browser');

    constructor(private restrictions: UserRestrictionsProvider,
                private admin: AdministrativeProvider) {

    }

    @Post('/auth')
    async login(@Body() body: { username:string,password: string }, @Res() res: Response) {
        const {username,password} = body;
        const {role, token} = await this.admin.authAdmin(username,password);
        return res.json({token, role});
    }

    @Post('/auth_validate')
    @UseJWT()
    async validateAuth(@Req() req: Request) {
        return {success: true};
    }
    @Get('/get_activity')
    @UseJWT()
    async getActivity(@Req() req: Request) {
        try {
            return await this.admin.getUserActivity()
        }catch (e) {
            return {success: false};
        }
    }
    @Get('/get_game')
    @UseJWT()
    async findGame(@Query('id') id: string) {
        return this.admin.findGameById(id);
    }
    @Post('/get_metrics')
    @UseJWT()
    async getMetrics(@Body() body: { start: number; end: number}) {

        return await this.admin.getMetrics(body.start, body.end)
        try {  }catch (e) {
            return {success: false};
        }
    }

    @Get('/get_online_users')
    @UseJWT()
    async getCountOnlineUsers(@Req() req: Request) {
        try {
            return await this.admin.getCountOnlineUsers()
        }catch (e) {
            return {success: false};
        }
    }
    @Post('/add_ban')
    @UseJWT()
    async addBanToUser(@Req() req: Request<AuthRouteParams>) {
        try {
            const result = await this.restrictions.addUserRestriction(
                req.body.type,
                req.body.applied_to,
                req.body.target,
                req.body.expiry)

            return {success: true, ...result};
        }catch (e) {
            return {success: false};
        }
    }

    @Get('/get_enviroments')
    @UseJWT()
    async getEnviroments(@Req() req: Request) {
        return await this.admin.getEnvironments();
    }
    @Post('/update_environments')
    @UseJWT()
    async updateEnviroments(@Req() req: Request) {
        const {environments,comment} = req.body;
        const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';

        await this.admin.admin.setLog(
            req.params.authData['userId'],
            'update_environments',{
                environments,
                comment
            }, ip.toString(), req.headers['user-agent'])
        return await this.admin.updateEnvironments(environments);
    }
    @Get('/get_profiles')
    @UseJWT()
    async getProfiles(@Req() req: Request) {
        return await this.admin.admin.getProfilesList();
    }

    @Post('/delete_ban')
    @UseJWT()
    async deleteBan(@Req() req: Request) {
        return await this.restrictions.removeRestrictionById(req.body.id)
    }
    @Post('/token_create')
    @UseJWT()
    async tokenCreate(@Req() req: Request) {
        const token = createJWTAuthToken(req.body.user_id);
        return {token}
    }


    @Get('get_profile')
    @UseJWT()
    async getProfile(@Req() req: Request) {
        try {
            const {id} = req.query;
            if (!id || typeof id !== 'string') {
                throw new HttpException('id or type error', HttpStatus.BAD_REQUEST);
            }
            return (await this.admin.admin.findProfiles(id, 1))[0];
        } catch (error) {
            console.error('notFound', error);
            throw new HttpException('userId nnotFound', HttpStatus.BAD_REQUEST);        }
    }

    @Get('game_list_finished')
    @UseJWT()
    async getGames(@Req() req: Request) {
        const {userId, limit, page} = req.query
        if (!userId) {
            throw new HttpException('userId not specified', HttpStatus.BAD_REQUEST);
        }

        return {};
    }

    @Put('edit_profile')
    @UseJWT()
    async editProfile(@Body() data: any) {
        console.log("edit_profile",);
        const {id, ...updateData} = data;

        if (!id) {
            return {success: false, message: 'ID not specified'};
        }

        try {
            const updatedProfile = await this.admin.admin.editProfile(Number(id), updateData);
            return {success: true, updatedProfile};
        } catch (error) {
            console.error('Profile update error:', error);
            return {
                success: false,
                message: 'Profile update error',
                error: error instanceof Error ? error.message : 'Unknown error'
            };
        }
    }

    @Get('find_profile')
    @UseJWT()
    async getUser(@Req() req: Request) {
        const {query} = req.query;

        return await this.admin.admin.findProfiles(query as string || '');
    }


    @Get('get_reports')
    @UseJWT()
    async getReports(@Req() req: Request) {
        try {

            const query = req.query;

            const page = parseInt(query.page as string) || 1;
            const limit = parseInt(query.limit as string) || 20;
            const sortBy = (query.sortBy as string) || 'iat';
            const sortOrder = ((query.sortOrder as string)?.toUpperCase() === 'ASC') ? 'ASC' : 'DESC';

            const offset = (page - 1) * limit;

            const allowedSortFields = ['id', 'from', 'type', 'subject', 'subject_id', 'iat'];
            if (!allowedSortFields.includes(sortBy)) {
                throw new HttpException('Invalid sortBy field', HttpStatus.BAD_REQUEST);
            }

            const startDate = query.startDate as string | undefined;
            const endDate = query.endDate as string | undefined;



            return await this.admin.admin.listReports({
                limit,
                offset,
                sortBy,
                sortOrder,
                startDate,
                endDate
            });


        } catch (error) {
            console.error('Error fetching reports:', error);
            throw new HttpException('Error fetching reports', HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }



    @Put('edit_report')
    @UseJWT()
    async editReport(@Body() data: any) {
        const {id, ...updateData} = data;

        if (!id) {
            throw new HttpException('Report ID is required', HttpStatus.BAD_REQUEST);
        }

        try {
            const updatedReport = await this.admin.admin.editReport(Number(id), updateData);
            return {success: true, updatedReport};
        } catch (error) {
            console.error('Error updating report:', error);
            throw new HttpException('Error updating report', HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    @Delete('delete_report')
    @UseJWT()
    async deleteReport(@Req() req: Request) {
        const {id} = req.query;
        if (!id) {
            throw new HttpException('Report ID is required', HttpStatus.BAD_REQUEST);
        }

        try {
            await this.admin.admin.deleteReport(Number(id));
            return {success: true, message: `Report ${id} deleted successfully`};
        } catch (error) {
            console.error('Error deleting report:', error);
            throw new HttpException('Error deleting report', HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    @Get('*')
    async serveStatic(@Req() req: Request, @Res() res: Response) {
        const url = req.url;
        const filePath = join(this.angularDistPath, url);

        try {
            if (url === '/' || !url.includes('.')) {
                res.sendFile(join(this.angularDistPath, 'index.html'));
            } else {
                res.sendFile(filePath);
            }
        } catch (error) {
            console.error(`Request processing error ${url}:`, error instanceof Error ? error.message : error);
            res.status(HttpStatus.NOT_FOUND).send('File not found');
        }
    }
}