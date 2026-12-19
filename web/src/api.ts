import { auth } from './firebase.ts';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new ApiError(401, 'Sign in required');
  const res = await fetch(`/api${path}`, { headers: { Authorization: `Bearer ${token}` }, signal });
  const body = await res.json().catch(() => null);
  if (!res.ok || body === null) {
    throw new ApiError(res.status, body?.error ?? 'Cannot reach the server. Is it running?');
  }
  return body as T;
}
