import { readFileSync } from 'node:fs';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { EMULATOR_PROJECT_ID, REAL_PROJECT_ID, keyPath, requireKeyFile, useEmulator } from './env.ts';

function createApp() {
  if (useEmulator) return initializeApp({ projectId: EMULATOR_PROJECT_ID });
  requireKeyFile();
  return initializeApp({
    credential: cert(JSON.parse(readFileSync(keyPath, 'utf8'))),
    projectId: REAL_PROJECT_ID,
  });
}

const app = createApp();
export const auth = getAuth(app);
export const db = getFirestore(app);
