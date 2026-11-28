/**
 * Binder nézet: a lapok sorrendje és oldalakra bontása (3 sor × 4 oszlop).
 *
 * Sorrend (Pali döntése): a Pokémonok egyben, csak időrendben.
 * 1. Nemzetközi blokk: szettek megjelenési sorrendjében, azon belül lapszám és nyomási
 *    változat szerint, és minden lapnál a nyelvi változatok egymás után
 *    (angol, német, francia, olasz, spanyol, portugál, latin-amerikai spanyol).
 * 2. Ázsiai blokk: nyelvenként külön (japán, koreai, egyszerűsített kínai, hagyományos
 *    kínai, thai, indonéz), mindegyiken belül a saját megjelenési időrendjében.
 * Ami egyikbe sem tartozik (később felvett nyelv), a végére kerül, nyelvenként.
 * A promók (pl. SV-P) a blokkjuk végére kerülnek, saját időrendben (Pali döntése);
 * utánuk jönnek a dátum nélküli szettek lapjai.
 */
import { isPromoSet, releaseDate } from './release-dates.js';
import type { Card } from './types.js';

export const BINDER_ROWS = 3;
export const BINDER_COLS = 4;
export const POCKETS_PER_PAGE = BINDER_ROWS * BINDER_COLS;

export const INTL_LANGUAGES = ['EN', 'DE', 'FR', 'IT', 'ES', 'PT', 'LA'] as const;
export const ASIAN_LANGUAGES = ['JA', 'KO', 'ZHS', 'ZHT', 'TH', 'ID'] as const;

/** Blokk: `intl` a nemzetközi, különben a nyelv rövid kódja. */
export type BinderBlock = string;

export interface BinderPocket {
  card: Card;
  /** Promó szett lapja (a blokk végén áll). */
  promo: boolean;
  /** A szett megjelenési dátuma, vagy `null`, ha nincs a táblában. */
  releaseDate: string | null;
}

export interface BinderPage {
  /** 1-től számozva, ahogy a binderben. */
  number: number;
  /** Az oldalon szereplő blokkok, sorrendben (egy oldalon több is lehet). */
  blocks: BinderBlock[];
  /** Mindig 12 elem; `null` az üresen maradó zseb. */
  pockets: (BinderPocket | null)[];
}

export interface BinderOptions {
  /** Minden blokk (a nemzetközi és minden ázsiai nyelv) új oldalon kezdődik. */
  newPagePerBlock?: boolean;
  /** Nyomási változat → sorrend (a finish-tábla sortOrder-e); ami nincs benne, a végére. */
  finishOrder?: ReadonlyMap<number, number>;
}

const INTL = new Set<string>(INTL_LANGUAGES);

export function binderBlock(card: Pick<Card, 'language'>): BinderBlock {
  return INTL.has(card.language.shortCode) ? 'intl' : card.language.shortCode;
}

function blockRank(block: BinderBlock, sortOrder: number): number {
  if (block === 'intl') return 0;
  const i = (ASIAN_LANGUAGES as readonly string[]).indexOf(block);
  return i >= 0 ? 1 + i : 100 + sortOrder;
}

/** A kártyaszám eleje számként (`007/SV-P` → 7); szám nélkül végtelen. */
function leadingNumber(cardNumber: string): number {
  const m = /\d+/u.exec(cardNumber);
  return m ? Number(m[0]) : Number.POSITIVE_INFINITY;
}

const text = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** A kártyák binder-sorrendben, a szettek dátumával. */
export function binderOrder(cards: readonly Card[], options: BinderOptions = {}): BinderPocket[] {
  const finishOrder = options.finishOrder;
  const finishRank = (c: Card) => finishOrder?.get(c.finish.id) ?? 10_000 + c.finish.id;
  const rows = cards.map((card) => {
    const block = binderBlock(card);
    return {
      card,
      block,
      blockRank: blockRank(block, card.language.sortOrder),
      date: releaseDate(card),
      promo: isPromoSet(card),
      number: leadingNumber(card.cardNumber),
      langRank:
        block === 'intl'
          ? (INTL_LANGUAGES as readonly string[]).indexOf(card.language.shortCode)
          : 0,
      finish: finishRank(card),
    };
  });
  const tail = (r: (typeof rows)[number]) => (r.date === null ? 2 : r.promo ? 1 : 0);
  rows.sort(
    (a, b) =>
      a.blockRank - b.blockRank ||
      // promók a blokk végére, utánuk a dátum nélküliek
      tail(a) - tail(b) ||
      text(a.date ?? '9999', b.date ?? '9999') ||
      text(a.card.setCode ?? '', b.card.setCode ?? '') ||
      text(a.card.setName, b.card.setName) ||
      a.number - b.number ||
      text(a.card.cardNumber, b.card.cardNumber) ||
      a.finish - b.finish ||
      text(a.card.finish.name, b.card.finish.name) ||
      a.langRank - b.langRank ||
      text(a.card.pokemon, b.card.pokemon) ||
      a.card.id - b.card.id,
  );
  return rows.map((r) => ({ card: r.card, promo: r.promo, releaseDate: r.date }));
}

/** Oldalakra bontás, 12 zsebbel oldalanként. */
export function binderPages(cards: readonly Card[], options: BinderOptions = {}): BinderPage[] {
  const pages: BinderPage[] = [];
  let current: BinderPage | null = null;
  let lastBlock: BinderBlock | null = null;
  let filled = 0;
  for (const pocket of binderOrder(cards, options)) {
    const block = binderBlock(pocket.card);
    const newBlock = block !== lastBlock;
    if (
      !current ||
      filled === POCKETS_PER_PAGE ||
      (newBlock && options.newPagePerBlock && filled > 0)
    ) {
      current = { number: pages.length + 1, blocks: [], pockets: [] };
      pages.push(current);
      filled = 0;
    }
    if (!current.blocks.includes(block)) current.blocks.push(block);
    current.pockets.push(pocket);
    filled++;
    lastBlock = block;
  }
  for (const p of pages) {
    while (p.pockets.length < POCKETS_PER_PAGE) p.pockets.push(null);
  }
  return pages;
}
