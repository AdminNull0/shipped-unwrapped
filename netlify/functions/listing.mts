import type { Config, Context } from '@netlify/functions';
import { setListed } from '../lib/store.js';
import { currentYear, fail, isSameOrigin, json, normalizeHandle, readJson, readOwnerKey, sha256 } from '../lib/http.js';

export default async (req: Request, context: Context) => {
  if (!isSameOrigin(req)) return fail(403, 'Cross-site request blocked.', 'cross_site');
  const handle = normalizeHandle(context.params?.handle);
  const key = readOwnerKey(req);
  const body = await readJson(req).catch(() => null);
  if (!handle || typeof body?.listed !== 'boolean') return fail(400, 'Invalid listing request.', 'bad_request');
  if (!key) return fail(403, 'Only the browser that created this manifest can list it.', 'not_owner');
  try {
    const row = await setListed(handle, currentYear(), body.listed, sha256(key));
    if (!row) return fail(403, 'Only the browser that created this manifest can list it.', 'not_owner');
    return json({ listed: row.listed });
  } catch (err) {
    console.error('listing error', err instanceof Error ? err.message : err);
    return fail(500, 'Could not update the board. Please try again.', 'internal');
  }
};

export const config: Config = { path: '/api/manifest/:handle/listing', method: 'POST' };
