import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { navigate } from '../router';

const HANDLE_RE = /^@?[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

export function HandleForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const handle = value.trim().replace(/^@/, '');
    if (!HANDLE_RE.test(handle)) {
      setError('Enter a GitHub handle: letters, numbers and single hyphens, up to 39 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.generate(handle);
      navigate(`/s/${res.manifest.login}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Network error. Check your connection and try again.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-describedby="handle-hint">
      <label htmlFor="handle" className="sr-only">GitHub handle</label>
      <div className="field">
        <span className="prefix" aria-hidden="true">github.com/</span>
        <input
          id="handle"
          name="handle"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="your-handle"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus={autoFocus}
          aria-invalid={!!error}
          aria-describedby={error ? 'handle-error' : 'handle-hint'}
        />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Loading cargo…' : 'Issue manifest'}
        </button>
      </div>
      {error ? (
        <p id="handle-error" className="field-error" role="alert">{error}</p>
      ) : (
        <p id="handle-hint" className="field-hint">
          Public data only. No sign-in. Takes about 5 seconds. <span className="kbd">Enter</span>
        </p>
      )}
    </form>
  );
}
