import { createApp } from './app.ts';
import { useEmulator } from './env.ts';
import { auth, db } from './firebase.ts';

const port = Number(process.env.PORT ?? 4000);
createApp(auth, db).listen(port, '127.0.0.1', () => {
  console.log(`API on http://127.0.0.1:${port} (${useEmulator ? 'emulators' : 'REAL project'})`);
});
