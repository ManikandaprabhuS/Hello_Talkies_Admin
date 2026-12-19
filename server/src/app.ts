import express, { type ErrorRequestHandler } from 'express';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import helmet from 'helmet';
import { requireAdmin } from './auth.ts';
import { feedbackRouter } from './routes/feedback.ts';

export function createApp(auth: Auth, db: Firestore) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  // No CORS headers on purpose: the web app reaches this API through its own origin.

  const api = express.Router();
  api.use(requireAdmin(auth));
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store'); // responses contain contact details
    next();
  });
  api.get('/me', (_req, res) => {
    res.json({ ...res.locals.user, admin: true });
  });
  api.use('/bug-reports', feedbackRouter(db, 'bug'));
  api.use('/feature-requests', feedbackRouter(db, 'feature'));
  app.use('/api', api);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  };
  app.use(onError);
  return app;
}
