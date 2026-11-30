/**
 * Szűrt lista szöveges exportja (S-69): vágólapra másolható, soronkénti szöveg.
 * Nincs oszlopigazítás (szóközös kitöltés), mert az proporcionális betűtípusban
 * (levél, chat) szétesne; minden kártya egy sor, a mezőket ` | ` választja el.
 */
import type { Card } from './types.js';

/** A kártya állapota a szövegben. */
export function textStatus(card: Pick<Card, 'owned' | 'onTheWay'>): string {
  if (card.owned) return 'Megvan';
  return card.onTheWay ? 'Úton' : 'Hiányzik';
}

/** Egy kártya egy sora; a megjegyzés sortörései szóközre cserélődnek, hogy a sor egyben maradjon. */
export function cardTextLine(card: Card): string {
  const set = card.setCode ? `${card.setName} (${card.setCode})` : card.setName;
  const note = card.note.replace(/\s+/gu, ' ').trim();
  const parts = [
    card.pokemon,
    set,
    card.cardNumber,
    card.finish.name,
    card.language.nameHu,
    textStatus(card),
  ];
  if (note) parts.push(note);
  return `- ${parts.join(' | ')}`;
}

export interface TextExportOptions {
  /** Dátum `ÉÉÉÉ-HH-NN` alakban. */
  date: string;
  /** Az aktív szűrők emberi leírása (pl. `Nyelv: Német`); üres, ha nincs szűrő. */
  filters?: readonly string[];
}

/** A teljes szöveg: fejléc (dátum, darabszámok, szűrők), üres sor, majd a kártyák a kapott sorrendben. */
export function formatCardsText(cards: readonly Card[], opts: TextExportOptions): string {
  const missing = cards.filter((c) => !c.owned).length;
  const onTheWay = cards.filter((c) => c.onTheWay).length;
  const head = [
    'Lechonk / Oinkologne Grand Master Set',
    `${opts.date} · ${cards.length} kártya, ebből ${missing} hiányzik` +
      (onTheWay > 0 ? `, ${onTheWay} úton` : ''),
  ];
  if (opts.filters && opts.filters.length > 0) head.push(`Szűrők: ${opts.filters.join('; ')}`);
  return `${[...head, '', ...cards.map(cardTextLine)].join('\n')}\n`;
}

/** Fájlnév a szűrőkből: ékezet nélkül, csak betű, szám, kötőjel (mint a szerveroldali exportnál). */
export function textFileName(namePart: string | undefined, date: string): string {
  const slug = (namePart ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-+|-+$/gu, '')
    .slice(0, 40);
  return `GMS-${slug || 'lista'}-${date}.txt`;
}
