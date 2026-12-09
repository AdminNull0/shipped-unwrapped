import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { MONTHS, num, serial } from '../format';
import { navigate, onLinkClick } from '../router';

export function CrewNew() {
  const [name, setName] = useState('');
  const [handles, setHandles] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const list = handles.split(/[\s,]+/).map((h) => h.trim().replace(/^@/, '')).filter(Boolean);
    if (name.trim().length < 2) return setError('Give the crew a name (2 to 48 characters).');
    if (list.length < 2 || list.length > 8) return setError('List 2 to 8 GitHub handles, separated by commas or spaces.');
    setBusy(true);
    setError(null);
    try {
      const r = await api.createCrew(name.trim(), list);
      navigate(`/crew/${r.slug}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Network error.');
      setBusy(false);
    }
  }

  return (
    <div className="page mt-l">
      <p className="eyebrow">Work tool · crew manifest</p>
      <h1 className="display section-title">Assemble a <span className="accent">crew.</span></h1>
      <p className="muted mt-m measure">
        A crew is a shared year-in-review for a team. Shipped issues a manifest for every member that does not have one,
        stores the crew in Netlify Database, and computes the rollups in SQL.
      </p>
      <form className="crew-form mt-l" onSubmit={submit} noValidate>
        <label htmlFor="crew-name">Crew name</label>
        <div className="field"><input id="crew-name" value={name} maxLength={48} onChange={(e) => setName(e.target.value)} placeholder="Platform team" /></div>
        <label htmlFor="crew-handles" className="mt-m">GitHub handles (2 to 8)</label>
        <div className="field"><input id="crew-handles" value={handles} onChange={(e) => setHandles(e.target.value)} placeholder="handle-one, handle-two, handle-three" autoCapitalize="none" spellCheck={false} /></div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <p className="mt-m">
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Loading every manifest…' : 'Create crew manifest'}</button>
        </p>
        <p className="field-hint">Uses public data only. New members can take a few seconds each.</p>
      </form>
    </div>
  );
}

export function CrewView({ slug }: { slug: string }) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.crew(slug).then(setData).catch((e) => setError(e instanceof ApiError ? e.message : 'Network error.'));
  }, [slug]);

  const months = useMemo(() => {
    const totals = new Array(12).fill(0);
    for (const d of data?.calendar ?? []) totals[new Date(d.day).getUTCMonth()] += d.total;
    return totals;
  }, [data]);

  if (error) return <div className="page mt-l"><div className="notice error" role="alert"><h2>Crew not found</h2><p className="muted">{error}</p></div></div>;
  if (!data) return <div className="page mt-l" aria-busy="true"><div className="skeleton" style={{ blockSize: 320 }} /></div>;

  const { crew, members, rollup, languages } = data;
  const maxMonth = Math.max(1, ...months);
  const maxLang = Math.max(1, ...languages.map((l: any) => l.contributions));
  const streakHolder = [...members].sort((a: any, b: any) => b.longest_streak - a.longest_streak)[0];
  const reviewer = [...members].sort((a: any, b: any) => b.reviews - a.reviews)[0];

  return (
    <div className="page mt-l">
      <p className="eyebrow">Crew manifest · {crew.year} · {num(rollup.members)} members</p>
      <h1 className="display section-title">{crew.name}</h1>
      <dl className="kpis mt-l">
        <div><dt>Crew contributions</dt><dd>{num(rollup.total)}</dd></div>
        <div><dt>Pull requests</dt><dd>{num(rollup.prs)}</dd></div>
        <div><dt>Reviews</dt><dd>{num(rollup.reviews)}</dd></div>
        <div><dt>Best streak</dt><dd>{num(rollup.best_streak)} d</dd></div>
      </dl>

      <div className="board-grid mt-l">
        <section className="panel" aria-labelledby="crew-months">
          <div className="panel-head"><span id="crew-months">Combined cargo by month</span><span className="muted">SUM over members</span></div>
          <div className="panel-body">
            <div className="months" role="img" aria-label="Crew contributions by month">
              {months.map((v, i) => (
                <div key={i} className="month">
                  <span className="col"><span style={{ transform: `scaleY(${v / maxMonth})` }} /></span>
                  <span className="lbl">{MONTHS[i].slice(0, 3)}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
        <aside className="stack">
          <section className="panel">
            <div className="panel-head"><span>Crew languages</span></div>
            <ul className="panel-body">
              {languages.map((l: any) => (
                <li key={l.name} className="bar-row">
                  <span>{l.name}</span>
                  <span className="bar"><span style={{ transform: `scaleX(${l.contributions / maxLang})` }} /></span>
                  <span className="val">{num(l.contributions)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="panel">
            <div className="panel-head"><span>Awards</span></div>
            <dl className="manifest-lines panel-body">
              {streakHolder && <div><dt>Longest streak</dt><dd>{streakHolder.login} · {num(streakHolder.longest_streak)} d</dd></div>}
              {reviewer && <div><dt>Most reviews</dt><dd>{reviewer.login} · {num(reviewer.reviews)}</dd></div>}
            </dl>
          </section>
        </aside>
      </div>

      <section className="panel mt-l" aria-labelledby="crew-members">
        <div className="panel-head">
          <span id="crew-members">Members</span>
          <button className="btn" onClick={async () => { await navigator.clipboard.writeText(window.location.href).catch(() => {}); setCopied(true); }}>
            {copied ? 'Link copied' : 'Copy crew link'}
          </button>
        </div>
        <div className="table-wrap">
          <table className="manifest-table">
            <thead><tr><th scope="col">Member</th><th scope="col">Serial</th><th scope="col">Contrib.</th><th scope="col">PRs</th><th scope="col">Reviews</th><th scope="col">Streak</th><th scope="col">Top language</th><th scope="col">Class</th></tr></thead>
            <tbody>
              {members.map((m: any) => (
                <tr key={m.login}>
                  <td><a className="who" href={`/s/${m.login}`} onClick={onLinkClick}><img src={m.avatar_url} alt="" width={28} height={28} loading="lazy" /><span>{m.login}</span></a></td>
                  <td className="muted">{serial(m.serial, crew.year)}</td>
                  <td>{num(m.total_contributions)}</td>
                  <td>{num(m.prs)}</td>
                  <td>{num(m.reviews)}</td>
                  <td>{num(m.longest_streak)}</td>
                  <td>{m.top_language ?? '—'}</td>
                  <td>{String(m.archetype).split('|')[1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
