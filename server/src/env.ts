import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const REAL_PROJECT_ID = 'hellotalkies-4aece';
export const EMULATOR_PROJECT_ID = 'demo-hellotalkies';

export const useEmulator =
  process.argv.includes('--emulator') || Boolean(process.env.FIRESTORE_EMULATOR_HOST);

// "demo-" projects cannot reach real Firebase, so emulator runs never touch live data.
if (useEmulator) {
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
}

export const keyPath = fileURLToPath(new URL('../service-account.json', import.meta.url));

export function requireKeyFile() {
  if (!existsSync(keyPath)) {
    throw new Error(`Service account key not found at ${keyPath}`);
  }
}
