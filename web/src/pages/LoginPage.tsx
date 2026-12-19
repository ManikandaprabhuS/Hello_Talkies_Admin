import { GoogleAuthProvider, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { useState, type FormEvent } from 'react';
import { auth } from '../firebase.ts';

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'Wrong email or password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': '',
  'auth/popup-blocked': 'The browser blocked the Google window. Allow pop-ups and try again.',
  'auth/operation-not-allowed': 'This sign-in method is turned off in the Firebase console.',
  'auth/unauthorized-domain': 'Open the dashboard at http://localhost:5173, not 127.0.0.1.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
};

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(MESSAGES[(err as { code?: string }).code ?? ''] ?? 'Sign-in failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void run(() => signInWithEmailAndPassword(auth, email.trim(), password));
  }

  function reset() {
    if (!email.trim()) {
      setError('Type your email first, then choose "Forgot password".');
      return;
    }
    void run(async () => {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice('If that account exists, a reset email is on its way.');
    });
  }

  return (
    <main className="card narrow">
      <h1>Hello Talkies Admin</h1>
      <form onSubmit={submit}>
        <label>
          Email
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" disabled={busy}>Sign in</button>
      </form>
      <button type="button" className="secondary" disabled={busy} onClick={() => void run(() => signInWithPopup(auth, new GoogleAuthProvider()))}>
        Sign in with Google
      </button>
      <button type="button" className="link" disabled={busy} onClick={reset}>Forgot password</button>
      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </main>
  );
}
