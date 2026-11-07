import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import * as express from 'express';
import * as bodyParser from 'body-parser';

const expressApp = express();
let cachedApp: any;

async function createApp() {
  if (!cachedApp) {
    const adapter = new ExpressAdapter(expressApp);
    const app = await NestFactory.create(AppModule, adapter);

    // Body parser for large uploads
    app.use(bodyParser.json({ limit: '50mb' }));
    app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

    app.enableCors({
      origin: '*',
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
      credentials: true,
    });

    app.setGlobalPrefix('api');
    await app.init();
    
    cachedApp = app;
  }
  return cachedApp;
}

export default async (req: any, res: any) => {
  await createApp();
  return expressApp(req, res);
};
