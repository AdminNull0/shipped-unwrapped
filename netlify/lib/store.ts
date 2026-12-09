// All Netlify Database access lives here. Every query is a parameterized tagged template.
import { getDatabase } from '@netlify/database';
import type { YearStats } from './stats.js';
import type { Archetype } from './archetype.js';

let _db: ReturnType<typeof getDatabase> | null = null;
export function db() {
  if (!_db) _db = getDatabase();
  return _db;
}

export interface Ranks {
  cohort: number;
  total: number; // percent_rank 0..1 (1 = best)
  streak: number;
  days: number;
  reviews: number;
  prs: number;
}

export async function rateLimited(key: string, max: number, windowMinutes: number): Promise<boolean> {
  const sql = db().sql;
  const rows = await sql`
    SELECT count(*)::int AS n FROM rate_events
    WHERE key = ${key} AND at > now() - make_interval(mins => ${windowMinutes})`;
  if (rows[0].n >= max) return true;
  await sql`INSERT INTO rate_events (key) VALUES (${key})`;
  return false;
}

export async function getManifest(handle: string, year: number) {
  const rows = await db().sql`SELECT * FROM manifests WHERE handle = ${handle.toLowerCase()} AND year = ${year}`;
  return rows[0] ?? null;
}

export async function upsertManifest(
  s: YearStats,
  a: Archetype,
  roast: string | null,
  year: number,
  ownerKeyHash: string | null,
) {
  const rows = await db().sql`
    INSERT INTO manifests (
      handle, year, login, name, avatar_url, total_contributions, commits, prs, reviews, issues, private_contributions,
      longest_streak, longest_streak_start, longest_streak_end, current_streak, active_days,
      busiest_month, busiest_month_total, busiest_weekday, weekend_share, best_day, best_day_total,
      peak_hour, hour_sample, top_language, language_count, languages, top_repos, calendar, hour_histogram,
      archetype, roast, owner_key_hash, updated_at
    ) VALUES (
      ${s.login.toLowerCase()}, ${year}, ${s.login}, ${s.name}, ${s.avatarUrl}, ${s.totalContributions}, ${s.commits},
      ${s.prs}, ${s.reviews}, ${s.issues}, ${s.privateContributions},
      ${s.longestStreak}, ${s.longestStreakStart}, ${s.longestStreakEnd}, ${s.currentStreak}, ${s.activeDays},
      ${s.busiestMonth}, ${s.busiestMonthTotal}, ${s.busiestWeekday}, ${s.weekendShare}, ${s.bestDay}, ${s.bestDayTotal},
      ${s.peakHour}, ${s.hourSample}, ${s.topLanguage}, ${s.languageCount},
      ${JSON.stringify(s.languages)}::jsonb, ${JSON.stringify(s.topRepos)}::jsonb,
      ${JSON.stringify(s.calendar)}::jsonb, ${JSON.stringify(s.hourHistogram)}::jsonb,
      ${`${a.code}|${a.title}|${a.reason}`}, ${roast}, ${ownerKeyHash}, now()
    )
    ON CONFLICT (handle, year) DO UPDATE SET
      login = EXCLUDED.login, name = EXCLUDED.name, avatar_url = EXCLUDED.avatar_url,
      total_contributions = EXCLUDED.total_contributions, commits = EXCLUDED.commits, prs = EXCLUDED.prs,
      reviews = EXCLUDED.reviews, issues = EXCLUDED.issues, private_contributions = EXCLUDED.private_contributions,
      longest_streak = EXCLUDED.longest_streak, longest_streak_start = EXCLUDED.longest_streak_start,
      longest_streak_end = EXCLUDED.longest_streak_end, current_streak = EXCLUDED.current_streak,
      active_days = EXCLUDED.active_days, busiest_month = EXCLUDED.busiest_month,
      busiest_month_total = EXCLUDED.busiest_month_total, busiest_weekday = EXCLUDED.busiest_weekday,
      weekend_share = EXCLUDED.weekend_share, best_day = EXCLUDED.best_day, best_day_total = EXCLUDED.best_day_total,
      peak_hour = EXCLUDED.peak_hour, hour_sample = EXCLUDED.hour_sample, top_language = EXCLUDED.top_language,
      language_count = EXCLUDED.language_count, languages = EXCLUDED.languages, top_repos = EXCLUDED.top_repos,
      calendar = EXCLUDED.calendar, hour_histogram = EXCLUDED.hour_histogram, archetype = EXCLUDED.archetype,
      roast = COALESCE(EXCLUDED.roast, manifests.roast),
      owner_key_hash = COALESCE(manifests.owner_key_hash, EXCLUDED.owner_key_hash),
      updated_at = now()
    RETURNING *`;
  return rows[0];
}

/** Live cohort ranking: the reason this app needs a database at all. */
export async function getRanks(handle: string, year: number): Promise<Ranks | null> {
  const rows = await db().sql`
    WITH ranked AS (
      SELECT handle,
        percent_rank() OVER (ORDER BY total_contributions) AS p_total,
        percent_rank() OVER (ORDER BY longest_streak)      AS p_streak,
        percent_rank() OVER (ORDER BY active_days)         AS p_days,
        percent_rank() OVER (ORDER BY reviews)             AS p_reviews,
        percent_rank() OVER (ORDER BY prs)                 AS p_prs,
        count(*) OVER ()                                   AS cohort
      FROM manifests WHERE year = ${year}
    )
    SELECT * FROM ranked WHERE handle = ${handle.toLowerCase()}`;
  const r = rows[0];
  if (!r) return null;
  return {
    cohort: Number(r.cohort),
    total: Number(r.p_total),
    streak: Number(r.p_streak),
    days: Number(r.p_days),
    reviews: Number(r.p_reviews),
    prs: Number(r.p_prs),
  };
}

export async function cohortStats(year: number) {
  const sql = db().sql;
  const [totals] = await sql`
    SELECT count(*)::int AS shippers,
           coalesce(sum(total_contributions), 0)::bigint AS contributions,
           coalesce(percentile_cont(0.5) WITHIN GROUP (ORDER BY longest_streak), 0) AS median_streak,
           coalesce(percentile_cont(0.5) WITHIN GROUP (ORDER BY total_contributions), 0) AS median_total,
           max(updated_at) AS last_shipped_at
    FROM manifests WHERE year = ${year}`;
  const languages = await sql`
    SELECT top_language AS name, count(*)::int AS shippers
    FROM manifests WHERE year = ${year} AND top_language IS NOT NULL
    GROUP BY top_language ORDER BY shippers DESC, name LIMIT 6`;
  const archetypes = await sql`
    SELECT split_part(archetype, '|', 2) AS title, count(*)::int AS shippers
    FROM manifests WHERE year = ${year}
    GROUP BY 1 ORDER BY shippers DESC LIMIT 8`;
  return {
    shippers: Number(totals.shippers),
    contributions: Number(totals.contributions),
    medianStreak: Number(totals.median_streak),
    medianTotal: Number(totals.median_total),
    lastShippedAt: totals.last_shipped_at,
    languages,
    archetypes,
  };
}

const SORTS = {
  total: 'total_contributions',
  streak: 'longest_streak',
  days: 'active_days',
  reviews: 'reviews',
} as const;
export type BoardSort = keyof typeof SORTS;
export const isBoardSort = (s: string | null): s is BoardSort => !!s && s in SORTS;

export async function board(year: number, sort: BoardSort) {
  const sql = db().sql;
  // Sort keys come from a fixed allowlist and each branch is a static, parameterized query.
  switch (sort) {
    case 'streak':
      return sql`SELECT login, name, avatar_url, serial, total_contributions, longest_streak, active_days, reviews, top_language, archetype
                 FROM manifests WHERE year = ${year} AND listed = TRUE ORDER BY longest_streak DESC, serial LIMIT 50`;
    case 'days':
      return sql`SELECT login, name, avatar_url, serial, total_contributions, longest_streak, active_days, reviews, top_language, archetype
                 FROM manifests WHERE year = ${year} AND listed = TRUE ORDER BY active_days DESC, serial LIMIT 50`;
    case 'reviews':
      return sql`SELECT login, name, avatar_url, serial, total_contributions, longest_streak, active_days, reviews, top_language, archetype
                 FROM manifests WHERE year = ${year} AND listed = TRUE ORDER BY reviews DESC, serial LIMIT 50`;
    default:
      return sql`SELECT login, name, avatar_url, serial, total_contributions, longest_streak, active_days, reviews, top_language, archetype
                 FROM manifests WHERE year = ${year} AND listed = TRUE ORDER BY total_contributions DESC, serial LIMIT 50`;
  }
}

export async function latest(year: number) {
  return db().sql`SELECT login, avatar_url, serial, total_contributions, archetype, updated_at
                  FROM manifests WHERE year = ${year} AND listed = TRUE ORDER BY updated_at DESC LIMIT 8`;
}

export async function setListed(handle: string, year: number, listed: boolean, ownerKeyHash: string) {
  const rows = await db().sql`
    UPDATE manifests SET listed = ${listed}, updated_at = updated_at
    WHERE handle = ${handle.toLowerCase()} AND year = ${year} AND owner_key_hash = ${ownerKeyHash}
    RETURNING listed`;
  return rows[0] ?? null;
}

export async function deleteManifest(handle: string, year: number, ownerKeyHash: string) {
  const rows = await db().sql`
    DELETE FROM manifests WHERE handle = ${handle.toLowerCase()} AND year = ${year} AND owner_key_hash = ${ownerKeyHash}
    RETURNING handle`;
  return rows.length > 0;
}

export async function createCrew(slug: string, name: string, year: number, handles: string[]) {
  const pool = db().pool;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('INSERT INTO crews (slug, name, year) VALUES ($1, $2, $3)', [slug, name, year]);
    for (const [i, h] of handles.entries()) {
      await client.query('INSERT INTO crew_members (crew_slug, handle, position) VALUES ($1, $2, $3)', [slug, h.toLowerCase(), i]);
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/** Crew year-in-review: rollups computed in Postgres across member manifests. */
export async function getCrew(slug: string) {
  const sql = db().sql;
  const [crew] = await sql`SELECT slug, name, year, created_at FROM crews WHERE slug = ${slug}`;
  if (!crew) return null;
  const members = await sql`
    SELECT m.login, m.name, m.avatar_url, m.serial, m.total_contributions, m.commits, m.prs, m.reviews,
           m.longest_streak, m.active_days, m.top_language, m.archetype, m.peak_hour
    FROM crew_members cm JOIN manifests m ON m.handle = cm.handle AND m.year = ${crew.year}
    WHERE cm.crew_slug = ${slug} ORDER BY cm.position`;
  const [rollup] = await sql`
    SELECT coalesce(sum(m.total_contributions),0)::int AS total, coalesce(sum(m.commits),0)::int AS commits,
           coalesce(sum(m.prs),0)::int AS prs, coalesce(sum(m.reviews),0)::int AS reviews,
           coalesce(max(m.longest_streak),0)::int AS best_streak, count(*)::int AS members
    FROM crew_members cm JOIN manifests m ON m.handle = cm.handle AND m.year = ${crew.year}
    WHERE cm.crew_slug = ${slug}`;
  // Combined daily calendar: element-wise sum of every member's counts array.
  const calendar = await sql`
    SELECT (m.calendar->>'start')::date + (c.ord - 1)::int AS day, sum(c.value::int)::int AS total
    FROM crew_members cm
    JOIN manifests m ON m.handle = cm.handle AND m.year = ${crew.year}
    CROSS JOIN LATERAL jsonb_array_elements_text(m.calendar->'counts') WITH ORDINALITY AS c(value, ord)
    WHERE cm.crew_slug = ${slug}
    GROUP BY 1 ORDER BY 1`;
  const languages = await sql`
    SELECT l->>'name' AS name, sum((l->>'contributions')::int)::int AS contributions
    FROM crew_members cm
    JOIN manifests m ON m.handle = cm.handle AND m.year = ${crew.year}
    CROSS JOIN LATERAL jsonb_array_elements(m.languages) AS l
    WHERE cm.crew_slug = ${slug}
    GROUP BY 1 ORDER BY 2 DESC LIMIT 6`;
  return { crew, members, rollup, calendar, languages };
}
