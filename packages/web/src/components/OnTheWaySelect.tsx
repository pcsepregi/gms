import type { OnTheWayFilter } from '@gms/shared';
import { hu } from '../i18n/hu';

const OPTIONS: OnTheWayFilter[] = ['all', 'only', 'not'];

/** Úton szűrő legördülő: mind / csak úton / nem úton (S-25/EF3). */
export function OnTheWaySelect({
  value,
  onChange,
}: {
  value: OnTheWayFilter;
  onChange: (value: OnTheWayFilter) => void;
}) {
  return (
    <label className="sort">
      <span className="sr-only">{hu.cards.onTheWayFilter.label}</span>
      <select
        className="input select"
        value={value}
        onChange={(e) => onChange(e.target.value as OnTheWayFilter)}
      >
        {OPTIONS.map((o) => (
          <option key={o} value={o}>
            {hu.cards.onTheWayFilter.label}: {hu.cards.onTheWayFilter[o]}
          </option>
        ))}
      </select>
    </label>
  );
}
