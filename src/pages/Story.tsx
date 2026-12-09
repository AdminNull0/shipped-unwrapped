import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError, type ManifestResponse } from '../api';
import { Odometer } from '../components/Odometer';
import { HandleForm } from '../components/HandleForm';
import { MONTHS, WEEKDAYS, hourLabel, num, serial, shiftName, shortDate, topPercent } from '../format';
import { navigate, onLinkClick } from '../router';

const SLIDES = ['Manifest', 'Cadence', 'Clock', 'Freight', 'Heavy lifts', 'Bill of lading'] as const;

export function Story({ handle }: { handle: string }) {
  const [data, setData] = useState<ManifestResponse | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    setData(null);
    setError(null);
    setStep(0);
    api.get(handle).then(setData).catch((e) => setError(e instanceof ApiError ? e : new ApiError(0, 'Network error.', 'network')));
  }, [handle]);

  const go = useCallback((n: number) => setStep((s) => Math.max(0, Math.min(SLIDES.length - 1, typeof n === 'number' ? n : s))), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); setStep((s) => Math.min(SLIDES.length - 1, s + 1)); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); setStep((s) => Math.max(0, s - 1)); }
      if (e.key === 'Home') setStep(0);
      if (e.key === 'End') setStep(SLIDES.length - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (error) {
    return (
      <div className="page mt-l">
        <div className={`notice ${error.status === 404 ? '' : 'error'}`} role={error.status === 404 ? undefined : 'alert'}>
          <h2>{error.status === 404 ? `No manifest for ${handle} yet` : 'Could not load this manifest'}</h2>
          <p className="muted">{error.status === 404 ? 'Issue it now. It takes about 5 seconds and uses public data only.' : error.message}</p>
        </div>
        <div className="mt-m"><HandleForm /></div>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="page mt-l" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading manifest</span>
        <div className="skeleton" style={{ blockSize: 24, inlineSize: 220 }} />
        <div className="skeleton mt-m" style={{ blockSize: 'min(40vh, 320px)' }} />
      </div>
    );
  }

  const { manifest: m, ranks } = data;
  return (
    <section className="story" aria-roledescription="carousel" aria-label={`${m.login}'s ${m.year} manifest`}>
      <div className="story-progress" role="tablist" aria-label="Slides" style={{ gridTemplateColumns: `repeat(${SLIDES.length}, 1fr)` }}>
        {SLIDES.map((s, i) => (
          <button
            key={s}
            role="tab"
            aria-selected={i === step}
            aria-current={i === step ? 'step' : undefined}
            className={i < step ? 'done' : undefined}
            onClick={() => go(i)}
            aria-label={`Slide ${i + 1}: ${s}`}
          />
        ))}
      </div>

      <div className="slide slide-enter" key={step} role="tabpanel" aria-label={SLIDES[step]}>
        {step === 0 && <SlideManifest data={data} />}
        {step === 1 && <SlideCadence data={data} />}
        {step === 2 && <SlideClock data={data} />}
        {step === 3 && <SlideFreight data={data} />}
        {step === 4 && <SlideLifts data={data} />}
        {step === 5 && <SlideBill data={data} onChange={setData} />}
      </div>

      <div className="story-nav">
        <button className="btn" onClick={() => go(step - 1)} disabled={step === 0} aria-label="Previous slide">← Prev</button>
        <span className="hint" aria-hidden="true">
          <span className="kbd">←</span><span className="kbd">→</span> to navigate · {String(step + 1).padStart(2, '0')}/{String(SLIDES.length).padStart(2, '0')} {SLIDES[step]}
          {ranks ? ` · cohort ${num(ranks.cohort)}` : ''}
        </span>
        {step < SLIDES.length - 1 ? (
          <button className="btn btn-primary" onClick={() => go(step + 1)} aria-label="Next slide">Next →</button>
        ) : (
          <a className="btn btn-primary" href="/board" onClick={onLinkClick}>See the board →</a>
        )}
      </div>
    </section>
  );
}

function Side({ data }: { data: ManifestResponse }) {
  const m = data.manifest;
  return (
    <aside className="side" aria-label="Manifest details">
      <div className="row" style={{ ['--gap' as string]: '16px' }}>
        <div className="avatar-frame"><img src={m.avatarUrl} alt={`${m.login} avatar`} width={80} height={80} /></div>
        <div>
          <div className="display" style={{ fontSize: 34 }}>{m.login}</div>
          <div className="muted tabular">{serial(m.serial, m.year)}</div>
        </div>
      </div>
      <dl className="manifest-lines">
        <div><dt>Consignor</dt><dd>{m.name ?? m.login}</dd></div>
        <div><dt>Commits</dt><dd>{num(m.commits)}</dd></div>
        <div><dt>Pull requests</dt><dd>{num(m.prs)}</dd></div>
        <div><dt>Reviews</dt><dd>{num(m.reviews)}</dd></div>
        <div><dt>Issues</dt><dd>{num(m.issues)}</dd></div>
        {m.privateContributions > 0 && <div><dt>Private (count only)</dt><dd>{num(m.privateContributions)}</dd></div>}
        <div><dt>Loaded</dt><dd>{new Date(m.updatedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</dd></div>
      </dl>
    </aside>
  );
}

function Rank({ p, cohort }: { p: number | undefined; cohort: number | undefined }) {
  if (p === undefined || cohort === undefined) return null;
  return <span className="rank-chip">{topPercent(p, cohort)}</span>;
}

function SlideManifest({ data }: { data: ManifestResponse }) {
  const m = data.manifest;
  return (
    <>
      <div className="main">
        <h2 className="kicker"><span>01 · Manifest</span><span>{m.year} season</span></h2>
        <div className="big-num"><Odometer value={m.totalContributions} /></div>
        <p className="lede">contributions shipped in {m.year}, across {num(m.activeDays)} active days.</p>
        <div className="mt-m"><Rank p={data.ranks?.total} cohort={data.ranks?.cohort} /></div>
      </div>
      <Side data={data} />
    </>
  );
}

function SlideCadence({ data }: { data: ManifestResponse }) {
  const m = data.manifest;
  const cells = useMemo(() => {
    const start = new Date(`${m.calendar.start}T00:00:00Z`);
    const pad = start.getUTCDay();
    const max = Math.max(1, ...m.calendar.counts);
    const s = m.longestStreakStart ?? '';
    const e = m.longestStreakEnd ?? '';
    const out: Array<{ key: string; l: number; streak: boolean; title: string }> = [];
    for (let i = 0; i < pad; i++) out.push({ key: `pad${i}`, l: -1, streak: false, title: '' });
    m.calendar.counts.forEach((c, i) => {
      const d = new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10);
      const l = c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4));
      out.push({ key: d, l, streak: !!s && d >= s && d <= e, title: `${d}: ${c} contributions` });
    });
    return out;
  }, [m]);

  return (
    <>
      <div className="main">
        <h2 className="kicker"><span>02 · Cadence</span><span>Longest streak</span></h2>
        <div className="big-num"><Odometer value={m.longestStreak} /><span className="big-unit">days</span></div>
        <p className="lede">
          {m.longestStreak > 0
            ? `From ${shortDate(m.longestStreakStart)} to ${shortDate(m.longestStreakEnd)} without missing a sailing. Current streak: ${num(m.currentStreak)} days.`
            : 'No streak recorded yet this year.'}
        </p>
        <div className="mt-m"><Rank p={data.ranks?.streak} cohort={data.ranks?.cohort} /></div>
        <div className="cal mt-l" role="img" aria-label={`Contribution calendar for ${m.year}; the longest streak is outlined`}>
          {cells.map((c) => (
            <span key={c.key} data-l={c.l < 0 ? undefined : c.l} data-streak={c.streak || undefined} style={c.l < 0 ? { visibility: 'hidden' } : undefined} title={c.title} />
          ))}
        </div>
      </div>
      <aside className="side">
        <dl className="manifest-lines">
          <div><dt>Busiest month</dt><dd>{m.busiestMonth === null ? '—' : `${MONTHS[m.busiestMonth]} · ${num(m.busiestMonthTotal)}`}</dd></div>
          <div><dt>Best single day</dt><dd>{m.bestDay ? `${shortDate(m.bestDay)} · ${num(m.bestDayTotal)}` : '—'}</dd></div>
          <div><dt>Active days</dt><dd>{num(m.activeDays)}</dd></div>
          <div><dt>Weekend share</dt><dd>{Math.round(m.weekendShare * 100)}%</dd></div>
        </dl>
        <Rank p={data.ranks?.days} cohort={data.ranks?.cohort} />
      </aside>
    </>
  );
}

function SlideClock({ data }: { data: ManifestResponse }) {
  const m = data.manifest;
  const max = Math.max(1, ...m.hourHistogram);
  return (
    <>
      <div className="main">
        <h2 className="kicker"><span>03 · Clock</span><span>When the cargo leaves port</span></h2>
        {m.hourSample > 0 ? (
          <>
            <div className="big-word">{shiftName(m.peakHour)}</div>
            <p className="lede">Peak push hour: {hourLabel(m.peakHour)}. Busiest weekday: {m.busiestWeekday === null ? '—' : WEEKDAYS[m.busiestWeekday]}.</p>
            <div className="hours mt-l" role="img" aria-label={`Pushes by hour of day, UTC, peak at ${hourLabel(m.peakHour)}`}>
              {m.hourHistogram.map((v, h) => (
                <span key={h} className={h === m.peakHour ? 'peak' : undefined} style={{ blockSize: `${Math.max(1, (v / max) * 100)}%` }} title={`${h}:00 UTC · ${v} pushes`} />
              ))}
            </div>
            <div className="hours-axis" aria-hidden="true">
              {m.hourHistogram.map((_, h) => <span key={h}>{h % 6 === 0 ? h : ''}</span>)}
            </div>
          </>
        ) : (
          <>
            <div className="big-word">Off the clock</div>
            <p className="lede">GitHub shows no public pushes for {m.login} in the last 90 days, so there is no clock to read.</p>
          </>
        )}
      </div>
      <aside className="side">
        <p className="muted" style={{ fontSize: 13 }}>
          Based on {num(m.hourSample)} public push events from the last 90 days (GitHub's public events window), in UTC.
        </p>
        <dl className="manifest-lines">
          <div><dt>Busiest weekday</dt><dd>{m.busiestWeekday === null ? '—' : WEEKDAYS[m.busiestWeekday]}</dd></div>
          <div><dt>Peak hour</dt><dd>{hourLabel(m.peakHour)}</dd></div>
        </dl>
      </aside>
    </>
  );
}

function SlideFreight({ data }: { data: ManifestResponse }) {
  const m = data.manifest;
  return (
    <>
      <div className="main">
        <h2 className="kicker"><span>04 · Freight</span><span>Top language by commits</span></h2>
        <div className="big-word accent">{m.topLanguage ?? 'Unlabeled'}</div>
        <p className="lede">
          {m.languages[0] ? `${Math.round(m.languages[0].share * 100)}% of this year's public commits landed in ${m.languages[0].name} repositories.` : 'No language data on public repositories this year.'}
        </p>
      </div>
      <aside className="side">
        <ul aria-label="Language share">
          {m.languages.map((l, i) => (
            <li key={l.name} className="bar-row">
              <span>{l.name}</span>
              <span className="bar"><span className={i === 0 ? undefined : 'signal'} style={{ transform: `scaleX(${l.share})` }} /></span>
              <span className="val">{Math.round(l.share * 100)}%</span>
            </li>
          ))}
        </ul>
        <p className="muted" style={{ fontSize: 12 }}>Share of commit contributions by each repository's primary language.</p>
      </aside>
    </>
  );
}

function SlideLifts({ data }: { data: ManifestResponse }) {
  const m = data.manifest;
  return (
    <>
      <div className="main">
        <h2 className="kicker"><span>05 · Heavy lifts</span><span>Most commits</span></h2>
        {m.topRepos.length ? (
          <ol className="repo-list">
            {m.topRepos.map((r, i) => (
              <li key={r.name}>
                <span className="idx">{String(i + 1).padStart(2, '0')}</span>
                <a className="nm" href={`https://github.com/${r.name}`} target="_blank" rel="noopener noreferrer">{r.name}</a>
                <span className="meta tabular">{num(r.contributions)} commits<br />{num(r.stars)} stars{r.language ? ` · ${r.language}` : ''}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="lede">No public repositories received commits this year.</p>
        )}
      </div>
      <aside className="side">
        <dl className="manifest-lines">
          <div><dt>Pull requests</dt><dd>{num(m.prs)}</dd></div>
          <div><dt>Reviews</dt><dd>{num(m.reviews)}</dd></div>
        </dl>
        <Rank p={data.ranks?.reviews} cohort={data.ranks?.cohort} />
      </aside>
    </>
  );
}

function SlideBill({ data, onChange }: { data: ManifestResponse; onChange: (d: ManifestResponse) => void }) {
  const m = data.manifest;
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const url = `${window.location.origin}/s/${m.login}`;
  const tweet = `My ${m.year} in code: ${num(m.totalContributions)} contributions, ${m.longestStreak}-day streak. Stamped "${m.archetype.title}". ${url} #NetlifyUnwrapped`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setMsg('Copy failed. Select the address bar to copy the link.');
    }
  }
  async function toggleListing() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.list(m.login, !m.listed);
      onChange({ ...data, manifest: { ...m, listed: r.listed } });
      setMsg(r.listed ? 'Listed on the public board.' : 'Removed from the public board.');
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : 'Network error.');
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!window.confirm('Delete this manifest from Shipped? This cannot be undone.')) return;
    try {
      await api.remove(m.login);
      navigate('/');
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : 'Network error.');
    }
  }

  return (
    <>
      <div className="main">
        <h2 className="kicker"><span>06 · Bill of lading</span><span>{serial(m.serial, m.year)}</span></h2>
        <div className="stamp stamp-in" aria-label={`Archetype: ${m.archetype.title}`}>
          <span className="code-tag">Class {m.archetype.code}</span>
          <span className="title">{m.archetype.title}</span>
        </div>
        <p className="lede">{m.archetype.reason}</p>
        {m.roast && <p className="roast">“{m.roast}”</p>}
        <div className="row mt-l">
          <button className="btn btn-primary" onClick={copy}>{copied ? 'Link copied' : 'Copy share link'}</button>
          <a className="btn" href={`https://x.com/intent/post?text=${encodeURIComponent(tweet)}`} target="_blank" rel="noopener noreferrer">Post on X</a>
          {data.owned && (
            <button className="btn" onClick={toggleListing} disabled={busy}>{m.listed ? 'Unlist from board' : 'List me on the board'}</button>
          )}
        </div>
        {msg && <p className="field-hint" role="status">{msg}</p>}
        {data.owned && (
          <p className="field-hint">
            You issued this manifest from this browser. <button className="linklike" onClick={remove}>Delete it</button>
          </p>
        )}
      </div>
      <aside className="side">
        <dl className="manifest-lines">
          <div><dt>Total</dt><dd>{num(m.totalContributions)}</dd></div>
          <div><dt>Streak</dt><dd>{num(m.longestStreak)} d</dd></div>
          <div><dt>Top language</dt><dd>{m.topLanguage ?? '—'}</dd></div>
          <div><dt>Shift</dt><dd>{shiftName(m.peakHour)}</dd></div>
          <div><dt>Cohort</dt><dd>{data.ranks ? topPercent(data.ranks.total, data.ranks.cohort) : '—'}</dd></div>
        </dl>
        {m.roast && <p className="muted" style={{ fontSize: 11 }}>Roast line written by an AI model from the stats above.</p>}
      </aside>
    </>
  );
}
