import { describe, expect, it } from 'vitest';
import { computeStats } from './stats.js';
import { pickArchetype } from './archetype.js';
import type { RawYear } from './github.js';

function year(counts: Record<string, number>, extra: Partial<RawYear> = {}): RawYear {
  const days = [];
  for (let d = new Date(Date.UTC(2026, 0, 1)); d <= new Date(Date.UTC(2026, 2, 31)); d = new Date(d.getTime() + 86400000)) {
    const key = d.toISOString().slice(0, 10);
    days.push({ date: key, contributionCount: counts[key] ?? 0 });
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return {
    login: 'octo-dev',
    name: 'Octo Dev',
    avatarUrl: 'https://avatars.githubusercontent.com/u/1',
    totals: { calendar: total, commits: total, prs: 3, reviews: 1, issues: 0, restricted: 0 },
    days,
    repos: [
      { nameWithOwner: 'octo-dev/a', isPrivate: false, isFork: false, stargazerCount: 5, primaryLanguage: { name: 'TypeScript' }, contributions: 30 },
      { nameWithOwner: 'octo-dev/b', isPrivate: false, isFork: false, stargazerCount: 1, primaryLanguage: { name: 'Go' }, contributions: 10 },
      { nameWithOwner: 'corp/secret', isPrivate: true, isFork: false, stargazerCount: 0, primaryLanguage: { name: 'Rust' }, contributions: 99 },
    ],
    pushHours: [23, 23, 1, 14],
    ...extra,
  };
}

describe('computeStats', () => {
  const today = new Date(Date.UTC(2026, 1, 28, 12));

  it('finds the longest streak and its dates', () => {
    const s = computeStats(year({ '2026-01-05': 1, '2026-01-06': 2, '2026-01-07': 1, '2026-01-20': 4 }), today);
    expect(s.longestStreak).toBe(3);
    expect(s.longestStreakStart).toBe('2026-01-05');
    expect(s.longestStreakEnd).toBe('2026-01-07');
    expect(s.activeDays).toBe(4);
    expect(s.bestDay).toBe('2026-01-20');
    expect(s.busiestMonth).toBe(0);
  });

  it('counts a current streak that ends yesterday when today is still empty', () => {
    const s = computeStats(year({ '2026-02-26': 1, '2026-02-27': 1 }), today);
    expect(s.currentStreak).toBe(2);
  });

  it('ignores private repositories for languages and top repos', () => {
    const s = computeStats(year({ '2026-01-02': 40 }), today);
    expect(s.topLanguage).toBe('TypeScript');
    expect(s.languages.map((l) => l.name)).toEqual(['TypeScript', 'Go']);
    expect(s.topRepos.every((r) => !r.name.startsWith('corp/'))).toBe(true);
    expect(s.languages[0].share).toBeCloseTo(0.75);
  });

  it('builds a 24-hour histogram from push hours', () => {
    const s = computeStats(year({ '2026-01-02': 1 }), today);
    expect(s.hourHistogram).toHaveLength(24);
    expect(s.peakHour).toBe(23);
    expect(s.hourSample).toBe(4);
  });
});

describe('pickArchetype', () => {
  const today = new Date(Date.UTC(2026, 1, 28, 12));
  it('stamps an empty year as Dry Dock', () => {
    expect(pickArchetype(computeStats(year({}), today)).code).toBe('DRY');
  });
  it('stamps a 60+ day streak as Streak Machine', () => {
    const counts: Record<string, number> = {};
    for (let i = 0; i < 61; i++) counts[new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)] = 1;
    expect(pickArchetype(computeStats(year(counts), new Date(Date.UTC(2026, 2, 31, 12)))).code).toBe('STK');
  });
});
