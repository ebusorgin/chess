import {
    CallHandler,
    ExecutionContext,
    HttpStatus,
    NestInterceptor,
    Injectable,
} from "@nestjs/common";
import { Observable, of } from "rxjs";
import { extractDeviceFingerprintData } from "../../modules/helpers/DeviceFingerprint.helpers";


@Injectable()
export class DeviceFingerprintInterceptor implements NestInterceptor {

    intercept(context: ExecutionContext, next: CallHandler<any>): Observable<any> {
        const request = context.switchToHttp().getRequest();
        const response = context.switchToHttp().getResponse();

        const override = request.headers['x-user-agent-override'];
        if (override) {
            request.headers['user-agent'] = override;
        }
        if (!+process.env.API_SERVER_ENFORCE_USERAGENT_VALIDATION!){
            return next.handle();
        }
        const validationResult = validateUserAgent(request.headers['user-agent']);

        if (!validationResult.success) {
            response.status(validationResult.status)
                .json({ success: false, error: validationResult.error });
            return of(null)
        }

        if (validationResult.recommendedBuild) {
            response.setHeader('X-Recommended-Version', `${validationResult.recommendedBuild}`);
        }


        return next.handle();
    }
}

export const validateUserAgent = (userAgent?: string) => {
    if (!userAgent) {
        return { success: false, status: 403, error: 'Access denied: Missing User-Agent' };
    }

    const fingerprintData = extractDeviceFingerprintData(userAgent);
    if (!fingerprintData || !fingerprintData.os || !fingerprintData.build) {
        return { success: false, status: 403, error: 'Access denied: Invalid User-Agent data' };
    }

    const platform = fingerprintData.platform?.toLowerCase();
    let minBuild: number;
    let recommendedBuild: number;

    const MIN_SUPPORTED_BUILD_IOS = process.env.MIN_SUPPORTED_BUILD_IOS || '100';
    const MIN_SUPPORTED_BUILD_ANDROID = process.env.MIN_SUPPORTED_BUILD_ANDROID || '100';
    const RECOMMENDED_BUILD_IOS = process.env.RECOMMENDED_BUILD_IOS || '200';
    const RECOMMENDED_BUILD_ANDROID = process.env.RECOMMENDED_BUILD_ANDROID || '200';

    if (platform === 'ios') {
        minBuild = parseInt(MIN_SUPPORTED_BUILD_IOS, 10);
        recommendedBuild = parseInt(RECOMMENDED_BUILD_IOS, 10);
    } else if (platform === 'android') {
        minBuild = parseInt(MIN_SUPPORTED_BUILD_ANDROID, 10);
        recommendedBuild = parseInt(RECOMMENDED_BUILD_ANDROID, 10);
    } else {
        return { success: false, status: HttpStatus.FORBIDDEN, error: 'Access denied: Unknown platform' };
    }

    if(recommendedBuild <= parseInt(fingerprintData.build)) recommendedBuild = 0;

    const buildNumber = parseInt(fingerprintData.build, 10);
    if (isNaN(buildNumber)) {
        return { success: false, status: HttpStatus.FORBIDDEN, error: 'Access denied: Invalid build number' };
    }

    if (buildNumber < minBuild) {
        return { success: false, status: 426, error: `Upgrade required. Minimum supported build is ${minBuild}` };
    }

    return { success: true, recommendedBuild };
};