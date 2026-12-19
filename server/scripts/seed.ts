// Sample data for the emulators only. It refuses to write to the real project.
process.argv.push('--emulator');
const { auth, db } = await import('../src/firebase.ts');
const { seedFeedback } = await import('./sample-data.ts');

await seedFeedback(db);

const email = 'admin@example.com';
const password = 'emulator-only-pass';
const user = await auth
  .getUserByEmail(email)
  .catch(() => auth.createUser({ email, password, emailVerified: true }));
await auth.setCustomUserClaims(user.uid, { admin: true });
console.log('Sample data written. Emulator admin login is in server/scripts/seed.ts.');
process.exit(0);
