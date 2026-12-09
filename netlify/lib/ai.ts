// One short roast line per manifest, generated through the Null AI Gateway (OpenAI-compatible).
// Fail-closed: if the gateway is unavailable we store null and the UI simply omits the line.
import type { YearStats } from './stats.js';
import type { Archetype } from './archetype.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export async function writeRoast(s: YearStats, a: Archetype): Promise<string | null> {
  const base = process.env.NULL_GATEWAY_URL;
  const token = process.env.NULL_GATEWAY_TOKEN;
  if (!base || !token) return null;

  const facts = [
    `developer handle: ${s.login}`,
    `archetype: ${a.title}`,
    `total contributions: ${s.totalContributions}`,
    `commits: ${s.commits}, pull requests: ${s.prs}, reviews: ${s.reviews}`,
    `longest streak: ${s.longestStreak} days`,
    `busiest month: ${s.busiestMonth === null ? 'none' : MONTHS[s.busiestMonth]}`,
    `top programming language: ${s.topLanguage ?? 'unknown'} (this is a language, not a name)`,
    `weekend share: ${Math.round(s.weekendShare * 100)}%`,
  ].join('; ');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/v1/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'x-null-route': 'triage',
        'x-null-fallback': 'true',
      },
      body: JSON.stringify({
        model: 'triage',
        temperature: 0.8,
        max_tokens: 80,
        messages: [
          {
            role: 'system',
            content:
              'You write one witty, warm line (max 140 characters) for a developer year-in-review styled as a shipping manifest. ' +
              'Address the developer as "you". Use cargo/shipping wordplay. Only use the facts given; format numbers with thousands separators. ' +
              'No hashtags, no emoji, no quotes, never insult the person.',
          },
          { role: 'user', content: facts },
        ],
      }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const line = body.choices?.[0]?.message?.content?.trim().replace(/^["'“”]+|["'“”]+$/g, '');
    if (!line) return null;
    return line.length > 160 ? `${line.slice(0, 157)}…` : line;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
