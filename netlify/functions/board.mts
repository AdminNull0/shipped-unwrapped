import type { Config } from '@netlify/functions';
import { board, cohortStats, isBoardSort, latest } from '../lib/store.js';
import { currentYear, fail, json } from '../lib/http.js';

export default async (req: Request) => {
  const url = new URL(req.url);
  const year = currentYear();
  try {
    if (url.pathname === '/api/stats') {
      const [cohort, recent] = await Promise.all([cohortStats(year), latest(year)]);
      return json({ year, cohort, recent }, 200, { 'Cache-Control': 'public, max-age=20' });
    }
    const sort = url.searchParams.get('sort') ?? 'total';
    if (!isBoardSort(sort)) return fail(400, 'Unknown sort.', 'bad_sort');
    const [rows, cohort] = await Promise.all([board(year, sort), cohortStats(year)]);
    return json({ year, sort, rows, cohort }, 200, { 'Cache-Control': 'public, max-age=20' });
  } catch (err) {
    console.error('board error', err instanceof Error ? err.message : err);
    return fail(500, 'The manifest board is unavailable right now.', 'internal');
  }
};

export const config: Config = { path: ['/api/board', '/api/stats'], method: 'GET' };
