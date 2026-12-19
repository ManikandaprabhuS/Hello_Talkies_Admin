import type { RequestHandler } from 'express';
import type { Auth } from 'firebase-admin/auth';

/** Lets a request through only with a valid ID token that carries admin: true. */
export function requireAdmin(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    let decoded;
    try {
      // true = also reject revoked sessions and disabled users
      decoded = await auth.verifyIdToken(token, true);
    } catch {
      res.status(401).json({ error: 'Your session is not valid. Sign in again.' });
      return;
    }
    if (decoded.admin !== true) {
      res.status(403).json({ error: 'This account is not an admin' });
      return;
    }
    res.locals.user = { uid: decoded.uid, email: decoded.email ?? null };
    next();
  };
}
