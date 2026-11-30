/** A GMS logó: Ultra ball vonalrajz, színe a szövegszín, egyetlen akcentussal. */
export function Logo() {
  return (
    <svg
      className="app-logo"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="16" cy="16" r="13" />
      <path d="M3 16h8.5M20.5 16H29" />
      <circle cx="16" cy="16" r="4.5" />
      <path d="M8.5 8.2C11 6.2 13.4 5.4 16 5.4" stroke="var(--accent)" />
    </svg>
  );
}
