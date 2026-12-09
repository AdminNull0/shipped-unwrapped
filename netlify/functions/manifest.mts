import type { Config, Context } from '@netlify/functions';
import { GitHubError } from '../lib/github.js';
import { generateManifest, toPublic } from '../lib/generate.js';
import { getManifest, getRanks, rateLimited, deleteManifest } from '../lib/store.js';
import {
  currentYear, fail, ipKey, isSameOrigin, json, newOwnerKey, normalizeHandle, ownerCookie, readJson, readOwnerKey, sha256,
} from '../lib/http.js';

export default async (req: Request, context: Context) => {
  const year = currentYear();
  const param = context.params?.handle;

  try {
    if (req.method === 'GET' && param) {
      const handle = normalizeHandle(param);
      if (!handle) return fail(400, 'That is not a valid GitHub handle.', 'bad_handle');
      const row = await getManifest(handle, year);
      if (!row) return fail(404, 'No manifest for this handle yet.', 'not_found');
      const ranks = await getRanks(handle, year);
      const key = readOwnerKey(req);
      return json(
        { manifest: toPublic(row), ranks, owned: !!key && row.owner_key_hash === sha256(key) },
        200,
        { 'Cache-Control': 'private, max-age=30' },
      );
    }

    if (req.method === 'POST' && !param) {
      if (!isSameOrigin(req)) return fail(403, 'Cross-site request blocked.', 'cross_site');
      const body = await readJson(req).catch(() => null);
      const handle = normalizeHandle(body?.handle);
      if (!handle) return fail(400, 'Enter a valid GitHub handle (letters, numbers, single hyphens).', 'bad_handle');

      if (await rateLimited(ipKey(context.ip), 20, 60)) {
        return fail(429, 'Too many manifests from this network. Try again within the hour.', 'rate_limited');
      }
      let key = readOwnerKey(req);
      const setCookie = !key;
      if (!key) key = newOwnerKey();

      const result = await generateManifest(handle, year, key);
      return json(result, result.refreshed ? 201 : 200, setCookie ? { 'Set-Cookie': ownerCookie(key) } : {});
    }

    if (req.method === 'DELETE' && param) {
      if (!isSameOrigin(req)) return fail(403, 'Cross-site request blocked.', 'cross_site');
      const handle = normalizeHandle(param);
      const key = readOwnerKey(req);
      if (!handle || !key) return fail(403, 'Only the browser that created this manifest can remove it.', 'not_owner');
      const ok = await deleteManifest(handle, year, sha256(key));
      return ok ? json({ deleted: true }) : fail(403, 'Only the browser that created this manifest can remove it.', 'not_owner');
    }

    return fail(405, 'Method not allowed.', 'method');
  } catch (err) {
    if (err instanceof GitHubError) return fail(err.status, err.message, 'github');
    console.error('manifest error', err instanceof Error ? err.message : err);
    return fail(500, 'Something went wrong while loading the manifest. Please try again.', 'internal');
  }
};

export const config: Config = {
  path: ['/api/manifest', '/api/manifest/:handle'],
  method: ['GET', 'POST', 'DELETE'],
};
