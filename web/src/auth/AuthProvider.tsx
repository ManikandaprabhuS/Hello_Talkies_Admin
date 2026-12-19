import { onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ApiError, apiGet } from '../api.ts';
import { auth } from '../firebase.ts';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'admin'; email: string }
  | { status: 'notAdmin'; email: string }
  | { status: 'error'; message: string };

interface AuthValue {
  state: AuthState;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const rejected = useRef(false); // keeps the "not an admin" page up after that user is signed out

  useEffect(() => {
    let latest = 0;
    return onAuthStateChanged(auth, async (user) => {
      const run = ++latest;
      if (!user) {
        if (!rejected.current) setState({ status: 'signedOut' });
        return;
      }
      rejected.current = false;
      setState({ status: 'loading' });
      const email = user.email ?? '';
      try {
        await apiGet('/me');
        if (run === latest) setState({ status: 'admin', email });
      } catch (err) {
        if (run !== latest) return;
        if (err instanceof ApiError && err.status === 403) {
          rejected.current = true;
          setState({ status: 'notAdmin', email });
          await firebaseSignOut(auth);
        } else {
          setState({ status: 'error', message: err instanceof Error ? err.message : 'Sign-in failed' });
        }
      }
    });
  }, []);

  async function signOut() {
    rejected.current = false;
    await firebaseSignOut(auth);
    setState({ status: 'signedOut' });
  }

  return <AuthContext.Provider value={{ state, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth needs AuthProvider');
  return value;
}
