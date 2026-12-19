import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: null as null | { email: string; getIdToken: () => Promise<string> },
  listener: null as null | ((u: unknown) => void),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('../src/firebase.ts', () => ({
  useEmulator: false,
  auth: { get currentUser() { return mocks.user; } },
}));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, cb: (u: unknown) => void) => {
    mocks.listener = cb;
    cb(mocks.user);
    return () => {};
  },
  signOut: mocks.signOut,
  signInWithEmailAndPassword: mocks.signIn,
  signInWithPopup: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  GoogleAuthProvider: class {},
}));

import { App } from '../src/App.tsx';
import { AuthProvider } from '../src/auth/AuthProvider.tsx';

const show = () =>
  render(
    <MemoryRouter initialEntries={['/bug-reports']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const signedInAs = (email: string) => (mocks.user = { email, getIdToken: async () => 'token' });

beforeEach(() => {
  mocks.user = null;
  mocks.signOut.mockImplementation(async () => {
    mocks.user = null;
    mocks.listener?.(null);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('login guard', () => {
  it('shows the login page when signed out, and no lists', () => {
    show();
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeTruthy();
    expect(screen.queryByText('Bug Reports')).toBeNull();
  });

  it('shows the lists to an admin and sends the token', async () => {
    signedInAs('boss@example.com');
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
      url === '/api/me' ? reply(200, { admin: true }) : reply(200, { items: [], nextCursor: null }),
    );
    vi.stubGlobal('fetch', fetchMock);
    show();
    expect(await screen.findByText('Nothing has been sent yet.')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/me', expect.objectContaining({ headers: { Authorization: 'Bearer token' } }));
  });

  it('signs out a non-admin and says so', async () => {
    signedInAs('someone@example.com');
    vi.stubGlobal('fetch', vi.fn(async () => reply(403, { error: 'This account is not an admin' })));
    show();
    expect(await screen.findByText('You are not an admin')).toBeTruthy();
    expect(mocks.signOut).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeTruthy();
  });

  it('shows a plain message for a wrong password', async () => {
    mocks.signIn.mockRejectedValue({ code: 'auth/invalid-credential' });
    show();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Wrong email or password.')).toBeTruthy();
  });
});
