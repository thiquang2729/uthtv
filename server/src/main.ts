import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as bodyParser from 'body-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Increase body size limit for file uploads (images, QR codes, avatars)
  app.use(bodyParser.json({ limit: '50mb' }));
  app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

  app.enableCors({
    origin: (origin, callback) => {
      // Cho phép requests không có origin (như Mobile apps, Postman)
      if (!origin) return callback(null, true);

      const allowedOrigins = [
        'https://client-site-bit-master-phuocanh.vercel.app',
        'https://client-g3te.vercel.app',
        'http://localhost:5173',
        'http://localhost:3000',
      ];

      // Cho phép các link preview động của Vercel (*.vercel.app)
      const isVercelPreview = /^https:\/\/.*\.vercel\.app$/.test(origin);

      if (allowedOrigins.includes(origin) || isVercelPreview) {
        callback(null, true);
      } else {
        callback(new Error('Blocked by CORS policy'));
      }
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  app.setGlobalPrefix('api');

  const PORT = process.env.PORT || 3001;
  await app.listen(PORT);
  console.log(`🚀 UTH-TV Media Payroll Backend running on http://localhost:${PORT}/api`);
}
bootstrap();