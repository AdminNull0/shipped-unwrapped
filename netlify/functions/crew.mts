import type { Config, Context } from '@netlify/functions';
import { randomBytes } from 'node:crypto';
import { GitHubError } from '../lib/github.js';
import { generateManifest } from '../lib/generate.js';
import { createCrew, getCrew, rateLimited } from '../lib/store.js';
import { currentYear, fail, ipKey, isSameOrigin, json, normalizeHandle, readJson, readOwnerKey } from '../lib/http.js';

const SLUG_RE = /^[a-z0-9-]{3,48}$/;

function slugify(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'crew';
  return `${base}-${randomBytes(3).toString('hex')}`;
}

export default async (req: Request, context: Context) => {
  const year = currentYear();
  try {
    if (req.method === 'GET') {
      const slug = context.params?.slug;
      if (!slug || !SLUG_RE.test(slug)) return fail(400, 'Invalid crew link.', 'bad_slug');
      const crew = await getCrew(slug);
      if (!crew) return fail(404, 'No crew at this address.', 'not_found');
      return json(crew, 200, { 'Cache-Control': 'public, max-age=30' });
    }

    if (!isSameOrigin(req)) return fail(403, 'Cross-site request blocked.', 'cross_site');
    const body = await readJson(req).catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 48) : '';
    if (name.length < 2) return fail(400, 'Give the crew a name (2 to 48 characters).', 'bad_name');
    if (!Array.isArray(body?.handles)) return fail(400, 'List 2 to 8 GitHub handles.', 'bad_handles');
    const handles = [...new Set(body.handles.map(normalizeHandle).filter(Boolean) as string[])];
    if (handles.length < 2 || handles.length > 8 || handles.length !== body.handles.length) {
      return fail(400, 'List 2 to 8 distinct, valid GitHub handles.', 'bad_handles');
    }
    // Separate bucket from manifest generation so 5 manifests do not block crew creation.
    if (await rateLimited(`crew:${ipKey(context.ip)}`, 5, 60)) {
      return fail(429, 'Too many crews from this network. Try again within the hour.', 'rate_limited');
    }

    const missing: string[] = [];
    for (const h of handles) {
      try {
        await generateManifest(h, year, null, { roast: false });
      } catch (e) {
        if (e instanceof GitHubError && e.status === 404) missing.push(h);
        else throw e;
      }
    }
    if (missing.length) return fail(404, `These handles do not exist on GitHub: ${missing.join(', ')}.`, 'unknown_handles');

    const slug = slugify(name);
    await createCrew(slug, name, year, handles);
    return json({ slug }, 201);
  } catch (err) {
    if (err instanceof GitHubError) return fail(err.status, err.message, 'github');
    console.error('crew error', err instanceof Error ? err.message : err);
    return fail(500, 'Could not assemble the crew. Please try again.', 'internal');
  }
};

export const config: Config = { path: ['/api/crew', '/api/crew/:slug'], method: ['GET', 'POST'] };
