import path from 'node:path';
import express from 'express';
import { engine } from 'express-handlebars';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { helpers } from './utils/hbsHelpers.js';
import { loadSessionUser } from './middlewares/webAuth.js';
import { flash } from './middlewares/flash.js';
import { notFoundHandler, errorHandler } from './middlewares/errorHandler.js';
import apiRouter from './routes/api/index.js';
import webRouter from './routes/web/index.js';
import { openApiSpec } from './docs/openapi.js';

/** Crea la app de Express. Debe llamarse después de conectar a MongoDB (la sesión usa la misma conexión). */
export function createApp() {
  const app = express();
  // Railway (y otros hosting) ponen un proxy HTTPS delante de la app
  app.set('trust proxy', 1);
  const root = process.cwd();

  app.disable('x-powered-by');
  app.engine(
    'hbs',
    engine({
      extname: '.hbs',
      defaultLayout: 'layout',
      layoutsDir: path.join(root, 'views', 'layouts'),
      partialsDir: path.join(root, 'views', 'partials'),
      helpers,
    })
  );
  app.set('view engine', 'hbs');
  app.set('views', path.join(root, 'views'));

  app.use(express.static(path.join(root, 'public')));
  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());

  // ---------- API REST (JWT, sin sesión) ----------
  app.get('/api-docs.json', (_req, res) => res.json(openApiSpec));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { customSiteTitle: 'ApiCenar - Swagger' }));
  app.use('/api', apiRouter);

  // ---------- Web (sesión) ----------
  app.use(
    session({
      name: 'appcenar.sid',
      secret: env.sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({ client: mongoose.connection.getClient(), collectionName: 'sessions' }),
      // En el despliegue (APP_URL con https) la cookie solo viaja por HTTPS
      cookie: { httpOnly: true, sameSite: 'lax', secure: env.appUrl.startsWith('https://'), maxAge: 1000 * 60 * 60 * 8 },
    })
  );
  app.use(flash);
  app.use((req, res, next) => {
    res.locals.success = req.flash('success');
    res.locals.error = req.flash('error');
    next();
  });
  app.use(loadSessionUser);
  app.use((req, res, next) => {
    // loadSessionUser puede agregar un flash de error (cuenta inactivada)
    const extra = req.flash('error');
    if (extra.length) res.locals.error = [...res.locals.error, ...extra];
    res.locals.query = req.query;
    next();
  });
  app.use('/', webRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
