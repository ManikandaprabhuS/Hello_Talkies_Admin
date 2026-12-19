import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { seedFeedback } from '../scripts/sample-data.ts';
import { createApp } from '../src/app.ts';
import { EMULATOR_PROJECT_ID, useEmulator } from '../src/env.ts';
import { auth, db } from '../src/firebase.ts';

if (!useEmulator) throw new Error('Run with "npm test" from the root (needs the emulators).');

const app = createApp(auth, db);
const password = 'emulator-only-pass';

async function tokenFor(email: string, admin: boolean) {
  const user = await auth.createUser({ email, password });
  if (admin) await auth.setCustomUserClaims(user.uid, { admin: true });
  const res = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  return ((await res.json()) as { idToken: string }).idToken;
}

let adminToken = '';
let userToken = '';
const get = (url: string, token: string) => request(app).get(url).set('Authorization', `Bearer ${token}`);
const asAdmin = (url: string) => get(url, adminToken);

beforeAll(async () => {
  await seedFeedback(db);
  adminToken = await tokenFor(`admin-${Date.now()}@example.com`, true);
  userToken = await tokenFor(`user-${Date.now()}@example.com`, false);
});

describe('admin check', () => {
  it('rejects a missing or bad token with 401', async () => {
    expect((await request(app).get('/api/bug-reports')).status).toBe(401);
    expect((await get('/api/me', 'nope')).status).toBe(401);
  });
  it('rejects a signed-in user who is not an admin with 403', async () => {
    for (const url of ['/api/me', '/api/bug-reports', '/api/feature-requests/sample-feature-000']) {
      expect((await get(url, userToken)).status).toBe(403);
    }
  });
  it('lets an admin in', async () => {
    expect((await asAdmin('/api/me')).body.admin).toBe(true);
  });
});

describe('lists', () => {
  it('pages newest first without repeats', async () => {
    const seen: string[] = [];
    let cursor: string | null = '';
    while (cursor !== null) {
      const res: request.Response = await asAdmin(`/api/bug-reports?limit=7${cursor && `&cursor=${cursor}`}`);
      expect(res.status).toBe(200);
      seen.push(...res.body.items.map((i: { id: string }) => i.id));
      cursor = res.body.nextCursor;
    }
    expect(seen).toHaveLength(30);
    expect(new Set(seen).size).toBe(30);
    expect(seen[0]).toBe('sample-bug-000');
    expect(seen[29]).toBe('sample-bug-029');
  });
  it('filters by category and status', async () => {
    const res = await asAdmin('/api/feature-requests?category=recording&status=new');
    expect(res.body.items.length).toBeGreaterThan(0);
    for (const item of res.body.items) {
      expect(item).toMatchObject({ category: 'recording', status: 'new', kind: 'feature' });
    }
  });
  it('searches title and reference, and pages the matches', async () => {
    const first = await asAdmin('/api/bug-reports?q=camera%20preview&limit=5');
    expect(first.body.items).toHaveLength(5);
    const rest = await asAdmin(`/api/bug-reports?q=camera%20preview&limit=5&cursor=${first.body.nextCursor}`);
    expect(rest.body.items).toHaveLength(3);
    expect(rest.body.nextCursor).toBeNull();
    const byRef = await asAdmin('/api/bug-reports?q=samp07');
    expect(byRef.body.items.map((i: { id: string }) => i.id)).toEqual(['sample-bug-007']);
  });
  it('rejects bad filters with 400', async () => {
    for (const q of ['category=teleprompter', 'status=planned', 'limit=1000', 'cursor=missing']) {
      expect((await asAdmin(`/api/bug-reports?${q}`)).status).toBe(400);
    }
  });
  it('returns one item, or 404', async () => {
    const res = await asAdmin('/api/bug-reports/sample-bug-000');
    expect(res.body).toMatchObject({ reference: 'BUG-SAMP00', contact_email: 'creator@example.com' });
    expect(res.body.created_at).toBe('2026-12-16T12:00:00.000Z');
    expect((await asAdmin('/api/bug-reports/nope')).status).toBe(404);
  });
});

describe('security rules', () => {
  const base = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${EMULATOR_PROJECT_ID}/databases/(default)/documents`;
  const headers = (token: string) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

  async function anonymousToken() {
    const res = await fetch(
      `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}' },
    );
    return ((await res.json()) as { idToken: string }).idToken;
  }

  const str = (stringValue: string) => ({ stringValue });
  function create(token: string, id: string, change: Record<string, unknown> = {}) {
    const fields = {
      schema_version: { integerValue: '1' },
      client_id: str(id),
      reference: str('BUG-7K3Q9F'),
      kind: str('bug'),
      category: str('camera'),
      title: str('Camera is black'),
      description: str('Nothing shows in the preview.'),
      contact_name: str('Asha'),
      contact_email: str('asha@example.com'),
      created_at: { timestampValue: new Date().toISOString() },
      status: str('new'),
      ...change,
    };
    const name = `projects/${EMULATOR_PROJECT_ID}/databases/(default)/documents/bug_reports/${id}`;
    return fetch(`${base}:commit`, {
      method: 'POST',
      headers: headers(token),
      body: JSON.stringify({
        writes: [{ update: { name, fields }, updateTransforms: [{ fieldPath: 'received_at', setToServerValue: 'REQUEST_TIME' }] }],
      }),
    });
  }

  it('block reads, even for the app and the admin', async () => {
    for (const token of [adminToken, userToken, await anonymousToken()]) {
      expect((await fetch(`${base}/bug_reports/sample-bug-000`, { headers: headers(token) })).status).toBe(403);
      expect((await fetch(`${base}/bug_reports`, { headers: headers(token) })).status).toBe(403);
    }
  });

  it('let the app add a valid report that the dashboard can read, and never change it', async () => {
    const token = await anonymousToken();
    const id = `rules-${Date.now()}`;
    expect((await create(token, id)).status).toBe(200);
    expect((await create(token, id, { title: str('Changed') })).status).toBe(403);
    expect((await asAdmin(`/api/bug-reports/${id}`)).body.title).toBe('Camera is black');
    expect((await fetch(`${base}/bug_reports/${id}`, { method: 'DELETE', headers: headers(token) })).status).toBe(403);
  });

  it('reject anything else', async () => {
    const token = await anonymousToken();
    const bad: Record<string, unknown>[] = [
      { status: str('fixed') },
      { admin_notes: str('x') },
      { title: str('x'.repeat(81)) },
      { description: str('x'.repeat(2001)) },
      { category: str('teleprompter') },
      { kind: str('feature') },
      { reference: str('BUG-000000') },
      { client_id: str('other') },
      { diagnostics: { mapValue: { fields: { extra: str('x') } } } },
    ];
    for (const [i, change] of bad.entries()) {
      expect((await create(token, `bad-${Date.now()}-${i}`, change)).status, JSON.stringify(change).slice(0, 60)).toBe(403);
    }
    // Only the app's anonymous sign-in may add reports.
    expect((await create(userToken, `bad-user-${Date.now()}`)).status).toBe(403);
    expect((await create('', `bad-none-${Date.now()}`)).status).toBeGreaterThanOrEqual(400);
  });
});
