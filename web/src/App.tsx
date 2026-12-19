import { NavLink, Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth/AuthProvider.tsx';
import { useEmulator } from './firebase.ts';
import { FeedbackDetailPage } from './pages/FeedbackDetailPage.tsx';
import { FeedbackListPage } from './pages/FeedbackListPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { NotAdminPage } from './pages/NotAdminPage.tsx';

export function App() {
  const { state, signOut } = useAuth();

  if (state.status === 'loading') return <p className="muted center">Loading…</p>;
  if (state.status === 'signedOut') return <LoginPage />;
  if (state.status === 'notAdmin') return <NotAdminPage email={state.email} onBack={() => void signOut()} />;
  if (state.status === 'error') {
    return (
      <main className="card narrow">
        <h1>Could not sign in</h1>
        <p>{state.message}</p>
        <button type="button" onClick={() => window.location.reload()}>Try again</button>
        <button type="button" className="secondary" onClick={() => void signOut()}>Sign out</button>
      </main>
    );
  }

  return (
    <>
      <header>
        <strong>Hello Talkies Admin{useEmulator && ' (test data)'}</strong>
        <nav>
          <NavLink to="/bug-reports">Bug Reports</NavLink>
          <NavLink to="/feature-requests">Feature Requests</NavLink>
        </nav>
        <span className="muted">{state.email}</span>
        <button type="button" className="secondary" onClick={() => void signOut()}>Sign out</button>
      </header>
      <main>
        <Routes>
          <Route path="/bug-reports" element={<FeedbackListPage key="bug" kind="bug" />} />
          <Route path="/bug-reports/:id" element={<FeedbackDetailPage key="bug" kind="bug" />} />
          <Route path="/feature-requests" element={<FeedbackListPage key="feature" kind="feature" />} />
          <Route path="/feature-requests/:id" element={<FeedbackDetailPage key="feature" kind="feature" />} />
          <Route path="*" element={<Navigate to="/bug-reports" replace />} />
        </Routes>
      </main>
    </>
  );
}
