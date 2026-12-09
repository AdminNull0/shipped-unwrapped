import { fetchYear, GitHubError } from './github.js';
import { computeStats } from './stats.js';
import { pickArchetype } from './archetype.js';
import { writeRoast } from './ai.js';
import { getManifest, getRanks, upsertManifest } from './store.js';
import { sha256 } from './http.js';

export const REFRESH_MINUTES = 10;

export function toPublic(row: any) {
  const [code, title, reason] = String(row.archetype).split('|');
  return {
    login: row.login,
    name: row.name,
    avatarUrl: row.avatar_url,
    serial: Number(row.serial),
    year: row.year,
    totalContributions: row.total_contributions,
    commits: row.commits,
    prs: row.prs,
    reviews: row.reviews,
    issues: row.issues,
    privateContributions: row.private_contributions,
    longestStreak: row.longest_streak,
    longestStreakStart: row.longest_streak_start,
    longestStreakEnd: row.longest_streak_end,
    currentStreak: row.current_streak,
    activeDays: row.active_days,
    busiestMonth: row.busiest_month,
    busiestMonthTotal: row.busiest_month_total,
    busiestWeekday: row.busiest_weekday,
    weekendShare: row.weekend_share,
    bestDay: row.best_day,
    bestDayTotal: row.best_day_total,
    peakHour: row.peak_hour,
    hourSample: row.hour_sample,
    hourHistogram: row.hour_histogram,
    topLanguage: row.top_language,
    languages: row.languages,
    topRepos: row.top_repos,
    calendar: row.calendar,
    archetype: { code, title, reason },
    roast: row.roast,
    listed: row.listed,
    updatedAt: row.updated_at,
  };
}

export async function generateManifest(
  handle: string,
  year: number,
  ownerKey: string | null,
  opts: { roast?: boolean } = {},
) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new GitHubError(503, 'Server is missing its GitHub credentials.');

  const existing = await getManifest(handle, year);
  const fresh =
    existing && Date.now() - new Date(existing.updated_at).getTime() < REFRESH_MINUTES * 60_000;
  let row = existing;
  if (!fresh) {
    const raw = await fetchYear(handle, year, token);
    const stats = computeStats(raw);
    const archetype = pickArchetype(stats);
    const keepRoast = !!existing?.roast && String(existing.archetype).startsWith(archetype.code);
    const roast = keepRoast || opts.roast === false ? null : await writeRoast(stats, archetype);
    row = await upsertManifest(stats, archetype, roast, year, ownerKey ? sha256(ownerKey) : null);
  }
  const ranks = await getRanks(handle, year);
  const owned = !!ownerKey && row.owner_key_hash === sha256(ownerKey);
  return { manifest: toPublic(row), ranks, owned, refreshed: !fresh };
}
