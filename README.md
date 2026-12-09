# Shipped

**Your year in code, ranked against everyone who shipped.**

Live: **https://shipped-unwrapped.netlify.app**
Built for Netlify Unwrapped 2026, Week 2 ("Work tools or year in review"), on **Netlify Database**.

Shipped turns a developer's public GitHub year into a cargo manifest: a six-slide story with a stamped serial number, an archetype class and a one-line roast. Most year-in-review generators compute your stats and forget them. Shipped stores every manifest as a row in Netlify Database, so every number is ranked live against everyone else who shipped this year. Teams can also form a **crew** and get a shared year-in-review computed in SQL.

## What the database does

Netlify Database is the core of the product, not a cache.

| Feature | How Netlify Database powers it |
|---|---|
| Live cohort ranks ("#3 of 41 shippers", "Top 7%") | `percent_rank()` window functions over all manifests for the year, run on every view |
| Permanent serial numbers ("No. 00042-2026") | `BIGSERIAL` column assigned on first issue |
| Manifest board | Opt-in listings sorted in Postgres, plus `GROUP BY` cohort languages and archetype classes |
| Crew year-in-review | `crews` + `crew_members` tables; combined calendar via `jsonb_array_elements_text … WITH ORDINALITY`, language and total rollups via aggregates |
| Landing counter | Cohort totals and medians via `percentile_cont` |
| Abuse protection | Rate limits stored in a `rate_events` table keyed by salted IP hashes |

Schema: [`netlify/database/migrations/20261209080000_create_manifests.sql`](netlify/database/migrations/20261209080000_create_manifests.sql). Queries: [`netlify/lib/store.ts`](netlify/lib/store.ts).

## Architecture

```mermaid
flowchart LR
  B[Browser · Vite + React SPA] -->|POST /api/manifest| F[Netlify Functions]
  F -->|GraphQL + events, read-only token| G[(GitHub API)]
  F -->|upsert + percent_rank| D[(Netlify Database · Postgres)]
  F -->|one roast line, fail-closed| A[Null AI Gateway · OpenAI-compatible]
  B -->|GET /api/manifest/:handle, /api/board, /api/stats, /api/crew/:slug| F
```

- `netlify/functions/manifest.mts`: issue, read and delete manifests.
- `netlify/functions/listing.mts`: opt in or out of the public board.
- `netlify/functions/board.mts`: board and cohort stats.
- `netlify/functions/crew.mts`: create and read crews.
- `netlify/lib/github.ts`: server-side GitHub ingest (public data only).
- `netlify/lib/stats.ts`, `netlify/lib/archetype.ts`: pure, unit-tested statistics and the rule-based archetype.
- `netlify/lib/ai.ts`: the optional roast line. If the model is unavailable the line is omitted; nothing is faked.

## Privacy and security

- Reads only public GitHub data with a fine-grained, public-read-only token kept server-side.
- Manifests are not shown on the board unless the browser that issued them opts in (an `HttpOnly`, `Secure`, `SameSite=Strict` `__Host-` cookie proves it). That browser can also delete the manifest.
- All SQL is parameterized (tagged templates). Inputs are validated against allowlists.
- State-changing requests require same-origin (Fetch Metadata + `Origin`).
- Strict CSP, HSTS, `nosniff`, `frame-ancestors 'none'` in `netlify.toml`.
- Rate limits store salted SHA-256 hashes, never IP addresses.

## Run locally

Requires Node 22.12+ and the Netlify CLI.

```bash
npm install
npx netlify dev          # local Postgres for Netlify Database is started automatically
npx netlify database migrations apply
npm test
```

Environment variables (set on the Netlify site): `GITHUB_TOKEN` (fine-grained, public repositories read-only), `NULL_GATEWAY_URL` and `NULL_GATEWAY_TOKEN` (optional AI roast), `RATE_SALT`.

## License

MIT
