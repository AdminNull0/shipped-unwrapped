/** Shipped mark: a stacked container seen end-on, three decks split by two corner posts. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="logo-mark">
      <rect width="32" height="32" rx="2" fill="currentColor" />
      <path d="M6 9h20v3H6zM6 14.5h20v3H6zM6 20h20v3H6z" fill="var(--ink)" />
      <path d="M12 9h2v14h-2zM18 9h2v14h-2z" fill="currentColor" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <LogoMark />
      <span className="wordmark-text">Shipped</span>
    </span>
  );
}
