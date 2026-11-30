/**
 * MS szintek: Base szint, Master szint, Grand Master szint (üzleti követelmény K-18).
 * Egy lap (sor) pontosan egy szintet kap, a szintek egymásra épülnek:
 * Master szint = Base + Master-extra, Grand Master szint = minden sor.
 * A GMS „Grand Master set” funkciójától független fogalom.
 */
import type { Card } from './types.js';

/** Egy sor szintje: `base` (Base), `master` (Master-extra), `grand` (Grand-extra). */
export type MsTier = 'base' | 'master' | 'grand';

/** A szűrő értéke: egy szint, egy szint összes lapja (kumulatív), vagy csak az extra. */
export type TierFilter = 'all' | 'base' | 'master' | 'grand' | 'masterExtra' | 'grandExtra';

export const TIER_FILTERS: readonly TierFilter[] = [
  'all',
  'base',
  'master',
  'grand',
  'masterExtra',
  'grandExtra',
];

/**
 * Alapértelmezés: a nyomási változat csak a Grand Master szintben szerepel-e. Az „alap” fajták
 * (Normal, Non-holo, Holo, Reverse Holo és a ball reverse holók) nem, a stampek és minden más igen.
 */
export function defaultMsGrand(finishName: string): boolean {
  const n = finishName.trim().toLowerCase();
  if (['normal', 'non-holo', 'normal holo', 'holo'].includes(n)) return false;
  return !(n.includes('reverse holo') && !n.includes('stamp'));
}

/**
 * Egy sor szintje. Grand Master szintű a Grand-ként jelölt nyomási változat; egyébként Base a
 * set számozott lapja (`n/összes`, n ≤ összes), Master a secret rare és a promó (a promóknál nincs
 * Base: minden lap a master set része).
 */
export function msTier(card: Pick<Card, 'cardNumber'> & { finish: { msGrand: boolean } }): MsTier {
  if (card.finish.msGrand) return 'grand';
  const m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/u.exec(card.cardNumber);
  return m !== null && Number(m[1]) <= Number(m[2]) ? 'base' : 'master';
}

/** Igaz, ha a sor szintje megfelel a szűrőnek. */
export function matchesTier(tier: MsTier, f: TierFilter): boolean {
  switch (f) {
    case 'all':
      return true;
    case 'base':
      return tier === 'base';
    case 'master':
      return tier !== 'grand';
    case 'grand':
      return true;
    case 'masterExtra':
      return tier === 'master';
    case 'grandExtra':
      return tier === 'grand';
  }
}

export interface TierProgress {
  owned: number;
  all: number;
}

/** Szintenkénti haladás (kumulatív: a Master tartalmazza a Base-t, a Grand a Mastert). */
export interface TierTotals {
  base: TierProgress;
  master: TierProgress;
  grand: TierProgress;
}

export interface SetTierStat extends TierTotals {
  key: string;
  label: string;
  /** A set logója (az MS statisztikánál a szerver tölti ki), különben `null`. */
  logoUrl: string | null;
}

export function tierTotals(
  cards: readonly (Pick<Card, 'owned' | 'cardNumber'> & { finish: { msGrand: boolean } })[],
): TierTotals {
  const t: TierTotals = {
    base: { owned: 0, all: 0 },
    master: { owned: 0, all: 0 },
    grand: { owned: 0, all: 0 },
  };
  for (const c of cards) {
    const tier = msTier(c);
    const levels: (keyof TierTotals)[] =
      tier === 'base'
        ? ['base', 'master', 'grand']
        : tier === 'master'
          ? ['master', 'grand']
          : ['grand'];
    for (const l of levels) {
      t[l].all++;
      if (c.owned) t[l].owned++;
    }
  }
  return t;
}
