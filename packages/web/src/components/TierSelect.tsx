import { TIER_FILTERS, type TierFilter } from '@gms/shared';
import { hu } from '../i18n/hu';

/** MS szint szűrő legördülő: Base / Master / Grand Master, valamint az extra lapok (K-18). */
export function TierSelect({
  value,
  onChange,
}: {
  value: TierFilter;
  onChange: (value: TierFilter) => void;
}) {
  const t = hu.cards.tier;
  return (
    <label className="sort">
      <span className="sr-only">{t.label}</span>
      <select
        className="input select"
        value={value}
        data-testid="tier-filter"
        onChange={(e) => onChange(e.target.value as TierFilter)}
      >
        {TIER_FILTERS.map((o) => (
          <option key={o} value={o}>
            {t.label}: {t[o]}
          </option>
        ))}
      </select>
    </label>
  );
}
