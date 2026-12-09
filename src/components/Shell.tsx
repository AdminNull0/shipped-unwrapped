import type { ReactNode } from 'react';
import { Wordmark } from './Logo';
import { onLinkClick } from '../router';

const NAV = [
  { href: '/', label: 'Manifest' },
  { href: '/board', label: 'Board' },
  { href: '/crew', label: 'Crews' },
  { href: '/how', label: 'How it works' },
];

export function Shell({ path, children }: { path: string; children: ReactNode }) {
  const current = (href: string) => (href === '/' ? path === '/' || path.startsWith('/s/') : path.startsWith(href));
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar">
        <a href="/" onClick={onLinkClick} aria-label="Shipped home" className="wordmark-link">
          <Wordmark />
        </a>
        <nav aria-label="Primary">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={onLinkClick} aria-current={current(n.href) ? 'page' : undefined}>
              {n.label}
            </a>
          ))}
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer className="footer">
        <p>
          Shipped reads only public GitHub activity and stores one manifest row per handle in Netlify Database so every
          stat can be ranked against the whole cohort. Manifests stay off the public board unless the browser that
          created them lists them, and that browser can delete the manifest at any time. Built for Netlify Unwrapped 2026.
        </p>
        <p>
          <a href="/how" onClick={onLinkClick}>How it works</a>
        </p>
      </footer>
    </>
  );
}
