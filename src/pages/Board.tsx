import { useEffect, useState } from 'react';
import { api, type BoardRow, type Cohort } from '../api';
import { num, serial } from '../format';
import { onLinkClick } from '../router';

const SORTS = [
  { key: 'total', label: 'Contributions', col: 'total_contributions' },
  { key: 'streak', label: 'Streak', col: 'longest_streak' },
  { key: 'days', label: 'Active days', col: 'active_days' },
  { key: 'reviews', label: 'Reviews', col: 'reviews' },
] as const;

export function Board() {
  const [sort, setSort] = useState<(typeof SORTS)[number]['key']>('total');
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [cohort, setCohort] = useState<Cohort | null>(null);
  const [year, setYear] = useState(new Date().getUTCFullYear());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRows(null);
    setError(null);
    api.board(sort)
      .then((b) => { setRows(b.rows); setCohort(b.cohort); setYear(b.year); })
      .catch(() => setError('The board is unavailable right now. Try again in a moment.'));
  }, [sort]);

  const maxLang = Math.max(1, ...(cohort?.languages.map((l) => l.shippers) ?? [1]));
  const maxArch = Math.max(1, ...(cohort?.archetypes.map((a) => a.shippers) ?? [1]));

  return (
    <div className="page mt-l">
      <p className="eyebrow"><span className="dot" aria-hidden="true" /> Manifest board · {year}</p>
      <h1 className="display section-title">The <span className="accent">board.</span></h1>
      <p className="muted mt-m measure">
        Opt-in listings from the cohort, sorted live in Postgres. Every manifest counts toward the cohort ranks, but only
        manifests their creator chose to list appear here.
      </p>

      {cohort && (
        <dl className="kpis mt-l">
          <div><dt>Manifests</dt><dd>{num(cohort.shippers)}</dd></div>
          <div><dt>Contributions</dt><dd>{num(cohort.contributions)}</dd></div>
          <div><dt>Median streak</dt><dd>{num(cohort.medianStreak)} d</dd></div>
          <div><dt>Median year</dt><dd>{num(cohort.medianTotal)}</dd></div>
        </dl>
      )}

      <div className="board-grid mt-l">
        <section className="panel" aria-labelledby="listings">
          <div className="panel-head">
            <span id="listings">Listed shippers</span>
            <div className="tabs" role="group" aria-label="Sort by">
              {SORTS.map((s) => (
                <button key={s.key} aria-pressed={sort === s.key} onClick={() => setSort(s.key)}>{s.label}</button>
              ))}
            </div>
          </div>
          {error ? (
            <p className="panel-body field-error" role="alert">{error}</p>
          ) : !rows ? (
            <div className="panel-body"><div className="skeleton" style={{ blockSize: 240 }} /></div>
          ) : rows.length === 0 ? (
            <div className="panel-body">
              <p>Nobody has listed a manifest yet.</p>
              <p className="muted">Issue yours and press "List me on the board" on the last slide.</p>
              <p className="mt-m"><a className="btn btn-primary" href="/" onClick={onLinkClick}>Issue a manifest</a></p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="manifest-table">
                <caption className="sr-only">Listed manifests sorted by {SORTS.find((s) => s.key === sort)?.label}</caption>
                <thead>
                  <tr><th scope="col">#</th><th scope="col">Shipper</th><th scope="col">Serial</th><th scope="col">Contrib.</th><th scope="col">Streak</th><th scope="col">Days</th><th scope="col">Reviews</th><th scope="col">Class</th></tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.serial}>
                      <td className="muted">{i + 1}</td>
                      <td>
                        <a className="who" href={`/s/${r.login}`} onClick={onLinkClick}>
                          <img src={r.avatar_url} alt="" width={28} height={28} loading="lazy" />
                          <span>{r.login}</span>
                        </a>
                      </td>
                      <td className="muted">{serial(r.serial, year)}</td>
                      <td>{num(r.total_contributions)}</td>
                      <td>{num(r.longest_streak)}</td>
                      <td>{num(r.active_days)}</td>
                      <td>{num(r.reviews)}</td>
                      <td>{r.archetype.split('|')[1]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="stack">
          <section className="panel" aria-labelledby="langs">
            <div className="panel-head"><span id="langs">Cohort top languages</span><span className="muted">GROUP BY</span></div>
            <ul className="panel-body">
              {cohort?.languages.map((l) => (
                <li key={l.name} className="bar-row">
                  <span>{l.name}</span>
                  <span className="bar"><span style={{ transform: `scaleX(${l.shippers / maxLang})` }} /></span>
                  <span className="val">{num(l.shippers)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="panel" aria-labelledby="archs">
            <div className="panel-head"><span id="archs">Archetype classes</span><span className="muted">GROUP BY</span></div>
            <ul className="panel-body">
              {cohort?.archetypes.map((a) => (
                <li key={a.title} className="bar-row">
                  <span>{a.title}</span>
                  <span className="bar"><span className="signal" style={{ transform: `scaleX(${a.shippers / maxArch})` }} /></span>
                  <span className="val">{num(a.shippers)}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
