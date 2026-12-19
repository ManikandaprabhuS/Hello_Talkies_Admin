// Runs the Firebase CLI with a modern JDK first on PATH (the emulators need Java 11+).
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const env = { ...process.env };
// Keep the emulator downloads (a few hundred MB) in this project, not on the system drive.
env.FIREBASE_EMULATORS_PATH ??= path.resolve(import.meta.dirname, '../.firebase/emulators');
const javaRoot = 'C:/Program Files/Java';
if (existsSync(javaRoot)) {
  const jdk = readdirSync(javaRoot).filter((n) => /^jdk-(1[1-9]|[2-9]\d)/.test(n)).sort().pop();
  if (jdk) {
    const key = Object.keys(env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
    env[key] = path.join(javaRoot, jdk, 'bin') + path.delimiter + env[key];
  }
}

const require = createRequire(import.meta.url);
const cli = path.join(path.dirname(require.resolve('firebase-tools/package.json')), 'lib/bin/firebase.js');
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { stdio: 'inherit', env });
process.exit(result.status ?? 1);
