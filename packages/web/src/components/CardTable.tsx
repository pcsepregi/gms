import { Link } from 'react-router';
import { useCollection } from '../collection';
import { isSingleMaster, msTier, type Card, type SortDir, type SortKey } from '@gms/shared';
import { hu } from '../i18n/hu';
import { CardImage } from './CardImage';
import { SortIcon } from './icons';

const t = hu.cards;

function noteStart(note: string): string {
  const first = note.split('\n').find((l) => l.trim()) ?? '';
  return first.length > 60 ? `${first.slice(0, 59)}…` : first;
}

interface Props {
  cards: Card[];
  sort: SortKey;
  dir: SortDir;
  /** Fejlécre kattintás: új oszlop növekvő rendezéssel, ugyanaz az oszlop irányt vált (S-70). */
  onSort: (key: SortKey) => void;
  linkSearch: string;
  onToggle: (card: Card) => void;
  onToggleOnTheWay: (card: Card) => void;
}

/** Sűrű táblázatos nézet (S-11/EF2). */
export function CardTable({
  cards,
  sort,
  dir,
  onSort,
  linkSearch,
  onToggle,
  onToggleOnTheWay,
}: Props) {
  const collection = useCollection();
  /** Rendezhető oszlopfej: gomb a címkével és az irányjelzővel, `aria-sort` a th-n. */
  const head = (key: SortKey, label: string, className?: string) => (
    <th
      scope="col"
      className={className}
      aria-sort={sort === key ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
    >
      <button
        type="button"
        className="th-sort"
        aria-label={t.sort.byColumn(label)}
        onClick={() => onSort(key)}
      >
        {label}
        {sort === key && <SortIcon dir={dir} />}
      </button>
    </th>
  );
  return (
    <div className="table-wrap">
      <table className="table card-table" data-testid="card-table">
        <thead>
          <tr>
            {head('owned', t.columns.owned, 'col-check')}
            {head('onTheWay', t.columns.onTheWay, 'col-check')}
            <th scope="col" className="col-thumb">
              <span className="sr-only">{t.columns.image}</span>
            </th>
            {head('pokemon', collection.ms ? t.columns.cardName : t.columns.pokemon)}
            {head('set', t.columns.set)}
            {head('setCode', t.columns.setCode)}
            {head('number', t.columns.number)}
            {head('finish', t.columns.finish)}
            {collection.ms && <th scope="col">{t.columns.tier}</th>}
            {!collection.ms && head('language', t.columns.language)}
            {head('note', t.columns.note)}
          </tr>
        </thead>
        <tbody>
          {cards.map((c) => (
            <tr key={c.id} data-owned={String(c.owned)} data-testid="card">
              <td className="col-check">
                <input
                  type="checkbox"
                  checked={c.owned}
                  aria-label={t.toggleOwned(
                    `${c.pokemon} ${c.cardNumber} ${c.finish.name} ${c.language.shortCode}`,
                  )}
                  onChange={() => onToggle(c)}
                />
              </td>
              <td className="col-check">
                <input
                  type="checkbox"
                  checked={c.onTheWay}
                  disabled={c.owned}
                  aria-label={t.toggleOnTheWay(
                    `${c.pokemon} ${c.cardNumber} ${c.finish.name} ${c.language.shortCode}`,
                  )}
                  onChange={() => onToggleOnTheWay(c)}
                />
              </td>
              <td className="col-thumb">
                <CardImage card={c} size="thumb" />
              </td>
              <td>
                <Link to={{ pathname: `${collection.cards}/${c.id}`, search: linkSearch }}>
                  {c.pokemon}
                </Link>
              </td>
              <td>{c.setName}</td>
              <td className="set-code">{c.setCode ?? '–'}</td>
              <td className="num">{c.cardNumber}</td>
              <td>{c.finish.name}</td>
              {collection.ms && (
                <td>{isSingleMaster(c) ? t.tier.promoRow : t.tier.row[msTier(c)]}</td>
              )}
              {!collection.ms && <td>{c.language.nameHu}</td>}
              <td className="col-note">{noteStart(c.note)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
