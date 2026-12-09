import { useEffect, useState } from 'react';
import { api, type Cohort } from '../api';
import { HandleForm } from '../components/HandleForm';
import { Odometer } from '../components/Odometer';
import { num, serial } from '../format';
import { onLinkClick } from '../router';

type Recent = Array<{ login: string; avatar_url: string; serial: number; total_contributions: number; archetype: string }>;

export function Landing() {
  const [cohort, setCohort] = useState<Cohort | null>(null);
  const [recent, setRecent] = useState<Recent>([]);
  const [year, setYear] = useState(new Date().getUTCFullYear());
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api.stats()
      .then((s) => { setCohort(s.cohort); setRecent(s.recent); setYear(s.year); })
      .catch(() => setFailed(true));
  }, []);

  return (
    <div className="page">
      <section className="hero grid-rules" aria-labelledby="hero-title">
        <div className="hero-main">
          <p className="eyebrow"><span className="dot" aria-hidden="true" /> Bill of lading · {year} season</p>
          <h1 id="hero-title" className="display hero-title">
            Your year in code, <span className="accent">ranked against everyone who shipped.</span>
          </h1>
          <p className="hero-lede">
            Enter a GitHub handle. Shipped loads the year's public contributions into a manifest, stores it in
            Netlify Database, and ranks every stat against all {cohort ? num(cohort.shippers) : 'the'} manifests issued so far.
          </p>
          <div className="mt-m"><HandleForm autoFocus /></div>
        </div>

        <aside className="hero-side" aria-label="Live cohort">
          <div className="panel">
            <div className="panel-head"><span>Live cohort · {year}</span><span className="muted">Netlify Database</span></div>
            {cohort ? (
              <dl className="kpis" style={{ ['--cols' as string]: 2 }}>
                <div><dt>Manifests issued</dt><dd><Odometer value={cohort.shippers} /></dd></div>
                <div><dt>Contributions carried</dt><dd><Odometer value={cohort.contributions} /></dd></div>
                <div><dt>Median streak</dt><dd>{num(cohort.medianStreak)}<span className="unit"> d</span></dd></div>
                <div><dt>Median year</dt><dd>{num(cohort.medianTotal)}</dd></div>
              </dl>
            ) : failed ? (
              <p className="panel-body muted">The cohort counter is unavailable right now.</p>
            ) : (
              <div className="panel-body"><div className="skeleton" style={{ blockSize: 148 }} /></div>
            )}
          </div>
          <div className="panel">
            <div className="panel-head"><span>Latest listed shipments</span><a href="/board" onClick={onLinkClick}>Board</a></div>
            {recent.length ? (
              <ul className="recent">
                {recent.slice(0, 5).map((r) => (
                  <li key={r.serial}>
                    <a href={`/s/${r.login}`} onClick={onLinkClick}>
                      <img src={r.avatar_url} alt="" width={24} height={24} loading="lazy" />
                      <span className="who">{r.login}</span>
                      <span className="muted tabular">{serial(r.serial, year)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="panel-body muted">No public listings yet. Issue a manifest and list it to appear here.</p>
            )}
          </div>
        </aside>
      </section>

      <ol className="spec-strip mt-xl" aria-label="How a manifest is made">
        <li>
          <span className="n">01 · Pull</span>
          <h3>Read the year</h3>
          <p>A Netlify Function queries GitHub for the year's public contribution calendar, pull requests, reviews and repositories.</p>
        </li>
        <li>
          <span className="n">02 · Load</span>
          <h3>Store the manifest</h3>
          <p>The computed stats are upserted as one row in Netlify Database, with a permanent serial number.</p>
        </li>
        <li>
          <span className="n">03 · Rank</span>
          <h3>Rank the cohort</h3>
          <p>Postgres window functions place every stat against all manifests in the database, live, on each view.</p>
        </li>
      </ol>

      <section className="mt-xl split" aria-labelledby="crew-title">
        <div>
          <p className="eyebrow">Work tool</p>
          <h2 id="crew-title" className="display section-title">Ship as a <span className="accent">crew.</span></h2>
          <p className="muted mt-m measure">
            Put 2 to 8 handles in one crew and get a shared year-in-review: combined calendar, total cargo, the crew's
            languages and who held the longest streak. The rollups are SQL aggregates over each member's manifest.
          </p>
          <p className="mt-m"><a className="btn" href="/crew" onClick={onLinkClick}>Assemble a crew</a></p>
        </div>
        <pre className="code" aria-label="The ranking query">
<span className="c">-- runs on every manifest view</span>{'\n'}
<span className="k">SELECT</span> handle,{'\n'}
{'  '}percent_rank() <span className="k">OVER</span> (<span className="k">ORDER BY</span> total_contributions),{'\n'}
{'  '}percent_rank() <span className="k">OVER</span> (<span className="k">ORDER BY</span> longest_streak),{'\n'}
{'  '}count(*) <span className="k">OVER</span> () <span className="k">AS</span> cohort{'\n'}
<span className="k">FROM</span> manifests <span className="k">WHERE</span> year = $1;
        </pre>
      </section>
    </div>
  );
}
