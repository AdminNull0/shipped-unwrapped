import { useEffect, useState } from 'react';
import { api, type Cohort } from '../api';
import { num } from '../format';

export function How() {
  const [cohort, setCohort] = useState<Cohort | null>(null);
  useEffect(() => { api.stats().then((s) => setCohort(s.cohort)).catch(() => {}); }, []);

  return (
    <div className="page mt-l">
      <p className="eyebrow">Under the hull</p>
      <h1 className="display section-title">How Shipped <span className="accent">works.</span></h1>
      <p className="muted mt-m measure">
        Year-in-review generators usually compute your stats and forget them. Shipped keeps every manifest in Netlify
        Database ({cohort ? `${num(cohort.shippers)} rows right now` : 'Postgres'}), so each number can be compared with
        everyone else who shipped this year.
      </p>

      <ol className="spec-strip mt-l">
        <li><span className="n">01 · Ingest</span><h3>GitHub, server-side</h3><p>A Netlify Function calls the GitHub GraphQL API with a read-only token for the year's contribution calendar, totals and repositories, plus the public events feed for push times.</p></li>
        <li><span className="n">02 · Store</span><h3>One row per year</h3><p>Stats are upserted into the <code>manifests</code> table. Arrays such as the calendar and the language split are JSONB columns.</p></li>
        <li><span className="n">03 · Rank</span><h3>Window functions</h3><p><code>percent_rank()</code> over the whole year's cohort runs on every view, so ranks shift as more people ship.</p></li>
      </ol>

      <div className="split mt-l">
        <div className="stack">
          <h2 className="display" style={{ fontSize: 40 }}>Crew rollups</h2>
          <p className="muted measure">A crew is a row in <code>crews</code> plus its members. The combined calendar is an element-wise sum of each member's JSONB counts, unnested with <code>jsonb_array_elements_text … WITH ORDINALITY</code>.</p>
          <h2 className="display mt-m" style={{ fontSize: 40 }}>Privacy</h2>
          <p className="muted measure">Only public GitHub data is read. Private contributions appear as a count only when the profile already shows them publicly. Manifests are not listed on the board unless the browser that issued them opts in, and that browser can delete them. Rate limits store salted hashes, never IP addresses.</p>
          <h2 className="display mt-m" style={{ fontSize: 40 }}>AI line</h2>
          <p className="muted measure">The archetype stamp is rule-based. The one-line roast is written by an AI model from the computed stats only, and is omitted when the model is unavailable.</p>
        </div>
        <pre className="code" aria-label="Crew calendar query">
<span className="c">-- combined crew calendar</span>{'\n'}
<span className="k">SELECT</span> (m.calendar-&gt;&gt;'start')::date + (c.ord - 1) <span className="k">AS</span> day,{'\n'}
{'       '}sum(c.value::int) <span className="k">AS</span> total{'\n'}
<span className="k">FROM</span> crew_members cm{'\n'}
<span className="k">JOIN</span> manifests m <span className="k">ON</span> m.handle = cm.handle{'\n'}
<span className="k">CROSS JOIN LATERAL</span>{'\n'}
{'  '}jsonb_array_elements_text(m.calendar-&gt;'counts'){'\n'}
{'  '}<span className="k">WITH ORDINALITY AS</span> c(value, ord){'\n'}
<span className="k">WHERE</span> cm.crew_slug = $1{'\n'}
<span className="k">GROUP BY</span> 1 <span className="k">ORDER BY</span> 1;
        </pre>
      </div>
    </div>
  );
}
