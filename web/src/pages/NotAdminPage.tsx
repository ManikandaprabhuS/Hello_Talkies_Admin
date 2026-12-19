export function NotAdminPage({ email, onBack }: { email: string; onBack: () => void }) {
  return (
    <main className="card narrow">
      <h1>You are not an admin</h1>
      <p>{email} does not have access to this dashboard. You have been signed out.</p>
      <button type="button" onClick={onBack}>Back to sign in</button>
    </main>
  );
}
