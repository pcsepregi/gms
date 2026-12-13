import { useSyncExternalStore } from 'react';

/** Telefonos töréspont: megegyezik a CSS-ben használt `max-width: 720px` értékkel. */
const QUERY = '(max-width: 720px)';

function matches() {
  return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
}

function subscribe(onChange: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

/** Igaz, ha a szűk (telefonos) elrendezés van érvényben; csak a szerkezeti eltérésekhez kell. */
export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, matches, () => false);
}
