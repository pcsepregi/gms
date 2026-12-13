import { Link } from 'react-router';
import { isSingleMaster, msTier, type Card } from '@gms/shared';
import { useCollection } from '../collection';
import { hu } from '../i18n/hu';
import { CardImage } from './CardImage';

const t = hu.cards;

interface Props {
  cards: Card[];
  linkSearch: string;
  onToggle: (card: Card) => void;
  onToggleOnTheWay: (card: Card) => void;
}

/** Telefonos sorlista a táblázat helyett: bélyegkép, név, set és változat, nagy pipa. */
export function CardList({ cards, linkSearch, onToggle, onToggleOnTheWay }: Props) {
  const collection = useCollection();
  return (
    <ul className="card-list" data-testid="card-list">
      {cards.map((c) => {
        const label = `${c.pokemon} ${c.cardNumber} ${c.finish.name} ${c.language.shortCode}`;
        return (
          <li key={c.id} className="card-row" data-owned={String(c.owned)} data-testid="card">
            <Link
              className="card-row-link"
              to={{ pathname: `${collection.cards}/${c.id}`, search: linkSearch }}
            >
              <span className="card-row-thumb">
                <CardImage card={c} size="thumb" />
              </span>
              <span className="card-row-text">
                <strong>{c.pokemon}</strong>
                <span className="muted small">{c.setName}</span>
                <span className="muted small">
                  {c.setCode && <span className="set-code">{c.setCode} </span>}
                  <span className="num">{c.cardNumber}</span> · {c.finish.name}
                  {!collection.ms && ` · ${c.language.shortCode}`}
                  {collection.ms &&
                    ` · ${isSingleMaster(c) ? t.tier.promoRow : t.tier.row[msTier(c)]}`}
                </span>
              </span>
            </Link>
            <span className="card-row-actions">
              {!c.owned && (
                <label className="tap-check way" title={t.columns.onTheWay}>
                  <input
                    type="checkbox"
                    checked={c.onTheWay}
                    aria-label={t.toggleOnTheWay(label)}
                    onChange={() => onToggleOnTheWay(c)}
                  />
                  <span className="small">{t.columns.onTheWay}</span>
                </label>
              )}
              <label className="tap-check">
                <input
                  type="checkbox"
                  checked={c.owned}
                  aria-label={t.toggleOwned(label)}
                  onChange={() => onToggle(c)}
                />
              </label>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
