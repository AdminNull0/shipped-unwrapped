// Pure, deterministic year statistics. No I/O here so it can be unit-tested.
import type { RawYear } from './github.js';

export interface LanguageShare {
  name: string;
  share: number; // 0..1
  contributions: number;
}

export interface TopRepo {
  name: string;
  contributions: number;
  stars: number;
  language: string | null;
}

export interface YearStats {
  login: string;
  name: string | null;
  avatarUrl: string;
  totalContributions: number;
  commits: number;
  prs: number;
  reviews: number;
  issues: number;
  privateContributions: number;
  longestStreak: number;
  longestStreakStart: string | null;
  longestStreakEnd: string | null;
  currentStreak: number;
  activeDays: number;
  busiestMonth: number | null; // 0..11
  busiestMonthTotal: number;
  busiestWeekday: number | null; // 0 = Sunday
  weekendShare: number;
  bestDay: string | null;
  bestDayTotal: number;
  peakHour: number | null; // UTC
  hourSample: number;
  hourHistogram: number[]; // 24 buckets, UTC
  topLanguage: string | null;
  languageCount: number;
  languages: LanguageShare[];
  topRepos: TopRepo[];
  calendar: { start: string; counts: number[] };
}

function argmax(values: number[]): number | null {
  let best = -1;
  let idx: number | null = null;
  values.forEach((v, i) => {
    if (v > best) {
      best = v;
      idx = i;
    }
  });
  return best > 0 ? idx : null;
}

export function computeStats(raw: RawYear, today = new Date()): YearStats {
  const todayKey = today.toISOString().slice(0, 10);
  const days = [...raw.days].filter((d) => d.date <= todayKey).sort((a, b) => a.date.localeCompare(b.date));

  let longest = 0;
  let longestStart: string | null = null;
  let longestEnd: string | null = null;
  let run = 0;
  let runStart: string | null = null;
  const monthTotals = new Array(12).fill(0);
  const weekdayTotals = new Array(7).fill(0);
  let active = 0;
  let weekend = 0;
  let sum = 0;
  let bestDay: string | null = null;
  let bestDayTotal = 0;

  for (const d of days) {
    const date = new Date(`${d.date}T00:00:00Z`);
    const c = d.contributionCount;
    sum += c;
    monthTotals[date.getUTCMonth()] += c;
    weekdayTotals[date.getUTCDay()] += c;
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) weekend += c;
    if (c > bestDayTotal) {
      bestDayTotal = c;
      bestDay = d.date;
    }
    if (c > 0) {
      active++;
      if (run === 0) runStart = d.date;
      run++;
      if (run > longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = d.date;
      }
    } else {
      run = 0;
    }
  }

  // Current streak counts back from today; an empty "today" does not break a streak yet.
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) current++;
    else if (i === days.length - 1 && days[i].date === todayKey) continue;
    else break;
  }

  const hourHistogram = new Array(24).fill(0);
  for (const h of raw.pushHours) hourHistogram[h]++;

  const publicRepos = raw.repos.filter((r) => !r.isPrivate);
  const langTotals = new Map<string, number>();
  let langSum = 0;
  for (const r of publicRepos) {
    const lang = r.primaryLanguage?.name;
    if (!lang) continue;
    langTotals.set(lang, (langTotals.get(lang) ?? 0) + r.contributions);
    langSum += r.contributions;
  }
  const languages: LanguageShare[] = [...langTotals.entries()]
    .map(([name, contributions]) => ({ name, contributions, share: langSum ? contributions / langSum : 0 }))
    .sort((a, b) => b.contributions - a.contributions);

  const topRepos: TopRepo[] = [...publicRepos]
    .sort((a, b) => b.contributions - a.contributions)
    .slice(0, 3)
    .map((r) => ({
      name: r.nameWithOwner,
      contributions: r.contributions,
      stars: r.stargazerCount,
      language: r.primaryLanguage?.name ?? null,
    }));

  const busiestMonth = argmax(monthTotals);
  return {
    login: raw.login,
    name: raw.name,
    avatarUrl: raw.avatarUrl,
    totalContributions: raw.totals.calendar,
    commits: raw.totals.commits,
    prs: raw.totals.prs,
    reviews: raw.totals.reviews,
    issues: raw.totals.issues,
    privateContributions: raw.totals.restricted,
    longestStreak: longest,
    longestStreakStart: longestStart,
    longestStreakEnd: longestEnd,
    currentStreak: current,
    activeDays: active,
    busiestMonth,
    busiestMonthTotal: busiestMonth === null ? 0 : monthTotals[busiestMonth],
    busiestWeekday: argmax(weekdayTotals),
    weekendShare: sum ? weekend / sum : 0,
    bestDay,
    bestDayTotal,
    peakHour: argmax(hourHistogram),
    hourSample: raw.pushHours.length,
    hourHistogram,
    topLanguage: languages[0]?.name ?? null,
    languageCount: languages.filter((l) => l.share >= 0.05).length,
    languages: languages.slice(0, 5),
    topRepos,
    calendar: { start: days[0]?.date ?? `${today.getUTCFullYear()}-01-01`, counts: days.map((d) => d.contributionCount) },
  };
}
