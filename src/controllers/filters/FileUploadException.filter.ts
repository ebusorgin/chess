import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from "@nestjs/common";
import { MulterError } from "multer";


@Catch(MulterError)
export class FileUploadExceptionFilter implements ExceptionFilter {

    catch(exception: MulterError, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse();

        if (exception.code === 'LIMIT_FILE_SIZE') {
            response.status(HttpStatus.PAYLOAD_TOO_LARGE).json({
                success: false,
                error: 'File size is too large. Please upload a smaller file.',
            });
        } else {
            response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
                success: false,
                error: `File upload error (${exception.code}): ${exception.message}`,
            });
        }
    }
    
}