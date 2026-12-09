// Deterministic archetype stamp. The AI roast is optional decoration on top; this is the source of truth.
import type { YearStats } from './stats.js';

export interface Archetype {
  code: string;
  title: string;
  reason: string;
}

export function pickArchetype(s: YearStats): Archetype {
  const topRepoShare =
    s.topRepos.length && s.commits > 0 ? s.topRepos[0].contributions / Math.max(1, s.commits) : 0;
  const nightPushes = s.hourHistogram.slice(22).concat(s.hourHistogram.slice(0, 5)).reduce((a, b) => a + b, 0);

  if (s.totalContributions === 0) {
    return { code: 'DRY', title: 'Dry Dock', reason: 'No public contributions recorded this year yet.' };
  }
  if (s.longestStreak >= 60) {
    return { code: 'STK', title: 'Streak Machine', reason: `${s.longestStreak} days in a row without missing a sailing.` };
  }
  if (s.reviews >= 25 && s.reviews >= s.prs) {
    return { code: 'REV', title: 'Reviewer-in-Chief', reason: `${s.reviews} reviews: more cargo inspected than loaded.` };
  }
  if (s.hourSample >= 15 && nightPushes / s.hourSample >= 0.4) {
    return { code: 'NGT', title: 'Night Shift Shipper', reason: 'Most pushes leave port after dark (UTC).' };
  }
  if (s.weekendShare >= 0.35) {
    return { code: 'WKD', title: 'Weekend Builder', reason: `${Math.round(s.weekendShare * 100)}% of the year shipped on Saturdays and Sundays.` };
  }
  if (s.languageCount >= 5) {
    return { code: 'PLY', title: 'Polyglot', reason: `${s.languageCount} languages carried at least 5% of the load.` };
  }
  if (topRepoShare >= 0.7 && s.topRepos[0]) {
    return { code: 'MNK', title: 'Monorepo Monk', reason: `Most commits went to one hull: ${s.topRepos[0].name}.` };
  }
  if (s.activeDays >= 200) {
    return { code: 'HLR', title: 'Steady Hauler', reason: `Active on ${s.activeDays} days of the year.` };
  }
  return { code: 'TRM', title: 'Tramp Freighter', reason: 'Ships when the cargo is ready, not on a schedule.' };
}
