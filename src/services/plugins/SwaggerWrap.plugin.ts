import { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

export const swaggerWrap = (
    app: INestApplication,
    title: string, version: string
) => {

    const config = new DocumentBuilder()
        .setTitle(title)
        .setDescription('API doc for '+title)
        .setVersion(version)
        .addSecurity('bearer', {
            type: 'http', scheme: 'bearer', bearerFormat: 'JWT'
        })
        .build()

    const document = SwaggerModule.createDocument(app, config)

    document.servers = [{
        url: (process.env.API_EXTERNAL_PROTO || 'http') +
        '://'+ (process.env.API_EXTERNAL_HOST || 'localhost'),
        description: 'API server'
    }]

    SwaggerModule.setup('api', app, document, { swaggerOptions: {
        persistAuthorization: true,
        requestInterceptor: (req: any) => {
            req.headers['X-User-Agent-Override'] = 'x-chess-android/1.0 (Build 120; Pixel 9 Pro; Android 15) WiFi';
            return req;
        },
    }})

}