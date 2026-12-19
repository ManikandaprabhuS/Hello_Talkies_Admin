// npm run grant-admin -- someone@example.com [--remove] [--force] [--emulator]
import { auth } from '../src/firebase.ts';

const args = process.argv.slice(2);
const email = args.find((a) => !a.startsWith('--'))?.trim().toLowerCase();
const remove = args.includes('--remove');

if (!email) {
  console.error('Usage: npm run grant-admin -- you@example.com [--remove]');
  process.exit(1);
}

let user = await auth.getUserByEmail(email).catch((err) => {
  if (err.code === 'auth/user-not-found') return null;
  throw err;
});

if (!user) {
  if (remove) {
    console.log(`No account for ${email}; nothing to remove.`);
    process.exit(0);
  }
  user = await auth.createUser({ email, emailVerified: true });
  console.log(`Created an account for ${email}. Sign in with Google, or use "Forgot password" to set one.`);
}

// Anyone can create an email/password account for any address. Check before trusting it.
const passwordOnly =
  user.providerData.length > 0 && user.providerData.every((p) => p.providerId === 'password');
if (!remove && passwordOnly && !user.emailVerified && !args.includes('--force')) {
  console.error(
    `${email} has an unverified password account created ${user.metadata.creationTime}.\n` +
      'If you added it yourself in the Firebase console, run again with --force.',
  );
  process.exit(1);
}

const claims = { ...user.customClaims };
if (remove) delete claims.admin;
else claims.admin = true;
await auth.setCustomUserClaims(user.uid, claims);
if (remove) await auth.revokeRefreshTokens(user.uid);

console.log(`${email} is ${remove ? 'no longer' : 'now'} an admin.`);
process.exit(0);
