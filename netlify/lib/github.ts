// Server-side GitHub ingest. Only public data is requested; the token never leaves the function.

export class GitHubError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface RawCalendarDay {
  date: string;
  contributionCount: number;
}

export interface RawRepoContribution {
  nameWithOwner: string;
  isPrivate: boolean;
  isFork: boolean;
  stargazerCount: number;
  primaryLanguage: { name: string } | null;
  contributions: number;
}

export interface RawYear {
  login: string;
  name: string | null;
  avatarUrl: string;
  totals: {
    calendar: number;
    commits: number;
    prs: number;
    reviews: number;
    issues: number;
    restricted: number;
  };
  days: RawCalendarDay[];
  repos: RawRepoContribution[];
  pushHours: number[]; // UTC hour (0..23) per public push, last ~90 days
}

const QUERY = `
query ShippedYear($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login
    name
    avatarUrl(size: 256)
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
      commitContributionsByRepository(maxRepositories: 25) {
        contributions { totalCount }
        repository {
          nameWithOwner
          isPrivate
          isFork
          stargazerCount
          primaryLanguage { name }
        }
      }
    }
  }
}`;

function headers(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    'User-Agent': 'shipped-unwrapped',
    Accept: 'application/vnd.github+json',
  };
}

async function fetchWithTimeout(url: string, init: RequestInit, ms = 12000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

async function fetchPushHours(login: string, token: string): Promise<number[]> {
  const hours: number[] = [];
  for (let page = 1; page <= 3; page++) {
    const res = await fetchWithTimeout(
      `https://api.github.com/users/${encodeURIComponent(login)}/events/public?per_page=100&page=${page}`,
      { headers: headers(token) },
    );
    if (!res.ok) break;
    const events = (await res.json()) as Array<{ type: string; created_at: string }>;
    for (const e of events) {
      if (e.type === 'PushEvent') hours.push(new Date(e.created_at).getUTCHours());
    }
    if (events.length < 100) break;
  }
  return hours;
}

export async function fetchYear(login: string, year: number, token: string, now = new Date()): Promise<RawYear> {
  const from = new Date(Date.UTC(year, 0, 1)).toISOString();
  const endOfYear = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
  const to = (now < endOfYear ? now : endOfYear).toISOString();

  const res = await fetchWithTimeout('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { login, from, to } }),
  });
  if (res.status === 401 || res.status === 403) throw new GitHubError(503, 'GitHub API is unavailable right now.');
  if (!res.ok) throw new GitHubError(502, `GitHub API returned ${res.status}.`);
  const body = (await res.json()) as {
    data?: { user: any };
    errors?: Array<{ type?: string; message: string }>;
  };
  if (body.errors?.some((e) => e.type === 'NOT_FOUND') || !body.data?.user) {
    throw new GitHubError(404, `No GitHub user named "${login}".`);
  }
  if (body.errors?.length) throw new GitHubError(502, 'GitHub API returned an error.');

  const u = body.data.user;
  const cc = u.contributionsCollection;
  const days: RawCalendarDay[] = cc.contributionCalendar.weeks
    .flatMap((w: any) => w.contributionDays)
    .filter((d: RawCalendarDay) => d.date.startsWith(String(year)));
  const repos: RawRepoContribution[] = cc.commitContributionsByRepository.map((r: any) => ({
    nameWithOwner: r.repository.nameWithOwner,
    isPrivate: r.repository.isPrivate,
    isFork: r.repository.isFork,
    stargazerCount: r.repository.stargazerCount,
    primaryLanguage: r.repository.primaryLanguage,
    contributions: r.contributions.totalCount,
  }));

  const pushHours = await fetchPushHours(u.login, token).catch(() => []);

  return {
    login: u.login,
    name: u.name,
    avatarUrl: u.avatarUrl,
    totals: {
      calendar: cc.contributionCalendar.totalContributions,
      commits: cc.totalCommitContributions,
      prs: cc.totalPullRequestContributions,
      reviews: cc.totalPullRequestReviewContributions,
      issues: cc.totalIssueContributions,
      restricted: cc.restrictedContributionsCount,
    },
    days,
    repos,
    pushHours,
  };
}
