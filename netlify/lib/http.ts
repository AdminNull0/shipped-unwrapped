import { createHash, randomBytes } from 'node:crypto';

export const HANDLE_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

export function json(data: unknown, status = 200, extra: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
}

export function fail(status: number, message: string, code: string): Response {
  return json({ error: { message, code } }, status);
}

export function normalizeHandle(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const h = input.trim().replace(/^@/, '');
  return HANDLE_RE.test(h) ? h : null;
}

export function currentYear(): number {
  return new Date().getUTCFullYear();
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function ipKey(ip: string | undefined): string {
  const salt = process.env.RATE_SALT ?? 'shipped';
  return `ip:${sha256(`${salt}:${ip ?? 'unknown'}`).slice(0, 32)}`;
}

const OWNER_COOKIE = '__Host-shipped_owner';

export function readOwnerKey(req: Request): string | null {
  const cookie = req.headers.get('cookie') ?? '';
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${OWNER_COOKIE}=([a-f0-9]{64})`));
  return m ? m[1] : null;
}

export function newOwnerKey(): string {
  return randomBytes(32).toString('hex');
}

export function ownerCookie(key: string): string {
  return `${OWNER_COOKIE}=${key}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=31536000`;
}

/** Same-origin guard for state-changing requests (Fetch Metadata + Origin). */
export function isSameOrigin(req: Request): boolean {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

export async function readJson(req: Request, maxBytes = 4096): Promise<any> {
  const text = await req.text();
  if (text.length > maxBytes) throw new Error('Body too large');
  return text ? JSON.parse(text) : {};
}
