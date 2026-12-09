export interface Archetype {
  code: string;
  title: string;
  reason: string;
}

export interface Manifest {
  login: string;
  name: string | null;
  avatarUrl: string;
  serial: number;
  year: number;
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
  busiestMonth: number | null;
  busiestMonthTotal: number;
  busiestWeekday: number | null;
  weekendShare: number;
  bestDay: string | null;
  bestDayTotal: number;
  peakHour: number | null;
  hourSample: number;
  hourHistogram: number[];
  topLanguage: string | null;
  languages: Array<{ name: string; share: number; contributions: number }>;
  topRepos: Array<{ name: string; contributions: number; stars: number; language: string | null }>;
  calendar: { start: string; counts: number[] };
  archetype: Archetype;
  roast: string | null;
  listed: boolean;
  updatedAt: string;
}

export interface Ranks {
  cohort: number;
  total: number;
  streak: number;
  days: number;
  reviews: number;
  prs: number;
}

export interface ManifestResponse {
  manifest: Manifest;
  ranks: Ranks | null;
  owned: boolean;
}

export interface Cohort {
  shippers: number;
  contributions: number;
  medianStreak: number;
  medianTotal: number;
  lastShippedAt: string | null;
  languages: Array<{ name: string; shippers: number }>;
  archetypes: Array<{ title: string; shippers: number }>;
}

export interface BoardRow {
  login: string;
  name: string | null;
  avatar_url: string;
  serial: number;
  total_contributions: number;
  longest_streak: number;
  active_days: number;
  reviews: number;
  top_language: string | null;
  archetype: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public code: string) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, body?.error?.message ?? 'Request failed.', body?.error?.code ?? 'unknown');
  }
  return body as T;
}

export const api = {
  generate: (handle: string) => call<ManifestResponse>('/api/manifest', { method: 'POST', body: JSON.stringify({ handle }) }),
  get: (handle: string) => call<ManifestResponse>(`/api/manifest/${encodeURIComponent(handle)}`),
  remove: (handle: string) => call<{ deleted: boolean }>(`/api/manifest/${encodeURIComponent(handle)}`, { method: 'DELETE' }),
  list: (handle: string, listed: boolean) =>
    call<{ listed: boolean }>(`/api/manifest/${encodeURIComponent(handle)}/listing`, { method: 'POST', body: JSON.stringify({ listed }) }),
  stats: () => call<{ year: number; cohort: Cohort; recent: Array<{ login: string; avatar_url: string; serial: number; total_contributions: number; archetype: string }> }>('/api/stats'),
  board: (sort: string) => call<{ year: number; sort: string; rows: BoardRow[]; cohort: Cohort }>(`/api/board?sort=${encodeURIComponent(sort)}`),
  createCrew: (name: string, handles: string[]) =>
    call<{ slug: string }>('/api/crew', { method: 'POST', body: JSON.stringify({ name, handles }) }),
  crew: (slug: string) => call<any>(`/api/crew/${encodeURIComponent(slug)}`),
};
