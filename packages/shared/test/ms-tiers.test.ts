import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUERY,
  computeStats,
  defaultMsGrand,
  filterCards,
  isSingleMaster,
  matchesTier,
  msTier,
  queryFromParams,
  queryToParams,
  tierTotals,
  type Card,
} from '../src/index.js';
import { makeCard } from './factory.js';

function msCard(cardNumber: string, finish: string, owned = false, setName = 'Set One'): Card {
  const c = makeCard({ cardNumber, finish, owned, setName });
  c.finish.msGrand = defaultMsGrand(finish);
  return c;
}

describe('MS szintek (T-MS-TIER-01)', () => {
  it('a nyomási változatok alapértelmezése: alap fajták nem Grand, a többi igen', () => {
    for (const n of [
      'Normal',
      'Non-holo',
      'Normal Holo',
      'Holo',
      'Reverse Holo',
      'Poké Ball Reverse Holo',
      'Master Ball Reverse Holo',
      'Reverse Holo — Poké Ball',
    ]) {
      expect(defaultMsGrand(n), n).toBe(false);
    }
    for (const n of [
      'Cosmos Holo',
      'Stamped – GameStop/Best Buy (Reverse Holo)',
      'Prismatic Evolutions Stamp, Jumbo Size',
      'Galaxy Holo',
    ]) {
      expect(defaultMsGrand(n), n).toBe(true);
    }
  });

  it('számozott lap alap variánsai Base, secret rare Master, a többi variáns Grand', () => {
    expect(msTier(msCard('63/198', 'Normal Holo'))).toBe('base');
    expect(msTier(msCard('63/198', 'Reverse Holo'))).toBe('base');
    expect(msTier(msCard('198/198', 'Poké Ball Reverse Holo'))).toBe('base');
    expect(msTier(msCard('199/198', 'Normal Holo'))).toBe('master');
    expect(msTier(msCard('63/198', 'Cosmos Holo'))).toBe('grand');
    expect(msTier(msCard('199/198', 'Cosmos Holo'))).toBe('grand');
  });

  it('promónál nincs Base: minden alap variáns Master', () => {
    expect(msTier(msCard('001', 'Normal Holo'))).toBe('master');
    expect(msTier(msCard('SVP001', 'Normal Holo'))).toBe('master');
    expect(msTier(msCard('001', 'Stamp'))).toBe('grand');
  });

  it('promó setnél egyetlen master set van: a stamp is Master, a set egyetlen mutatót kap', () => {
    const promo = (n: string, f: string, owned = false) =>
      msCard(n, f, owned, 'Scarlet & Violet Promos');
    expect(msTier(promo('SVP 001', 'Stamp'))).toBe('master');
    const cards = [
      promo('SVP 001', 'Normal Holo', true),
      promo('SVP 002', 'Stamp'),
      msCard('1/10', 'Normal Holo'),
    ];
    const stats = computeStats(cards, new Map());
    const p = stats.bySetTier.find((x) => x.key === 'Scarlet & Violet Promos');
    expect(p).toMatchObject({ singleMaster: true, base: { all: 0 }, master: { owned: 1, all: 2 } });
    expect(stats.bySetTier.find((x) => x.key === 'Set One')?.singleMaster).toBe(false);
  });

  it('a 30th Celebration kollekció is egyetlen master set', () => {
    const c = makeCard({ setName: '30th Celebration', setCode: '30C', cardNumber: '001' });
    c.finish.msGrand = true;
    expect(isSingleMaster(c)).toBe(true);
    expect(msTier(c)).toBe('master');
    const stats = computeStats([c], new Map());
    expect(stats.bySetTier[0]).toMatchObject({ singleMaster: true, era: 'Mega Evolution' });
  });

  it('a Grand szint beállítása a nyomási változatnál módosítja a szintet', () => {
    const c = msCard('63/198', 'Reverse Holo');
    c.finish.msGrand = true;
    expect(msTier(c)).toBe('grand');
  });

  it('a szintek kumulatívak, a haladás megvan/összes', () => {
    const cards = [
      msCard('1/10', 'Normal Holo', true),
      msCard('1/10', 'Reverse Holo'),
      msCard('11/10', 'Normal Holo', true),
      msCard('1/10', 'Cosmos Holo', true),
    ];
    expect(tierTotals(cards)).toEqual({
      base: { owned: 1, all: 2 },
      master: { owned: 2, all: 3 },
      grand: { owned: 3, all: 4 },
    });
    const stats = computeStats(cards, new Map());
    expect(stats.tiers).toEqual(tierTotals(cards));
    expect(stats.bySetTier).toHaveLength(1);
    expect(stats.bySetTier[0]).toMatchObject({ key: 'Set One', grand: { all: 4 } });
  });

  it('a szűrő minden változata: Base, Master, Grand, csak Master-extra, csak Grand-extra', () => {
    const base = msCard('1/10', 'Normal Holo');
    const master = msCard('11/10', 'Normal Holo');
    const grand = msCard('1/10', 'Cosmos Holo');
    const all = [base, master, grand];
    const ids = (tier: Parameters<typeof matchesTier>[1]) =>
      filterCards(all, { ...DEFAULT_QUERY, tier }).map((c) => c.id);
    expect(ids('all')).toEqual([base.id, master.id, grand.id]);
    expect(ids('base')).toEqual([base.id]);
    expect(ids('master')).toEqual([base.id, master.id]);
    expect(ids('grand')).toEqual([base.id, master.id, grand.id]);
    expect(ids('masterExtra')).toEqual([master.id]);
    expect(ids('grandExtra')).toEqual([grand.id]);
  });

  it('a szint szűrő az URL-ben él (szint=…)', () => {
    for (const [tier, param] of [
      ['base', 'base'],
      ['master', 'master'],
      ['grand', 'grand'],
      ['masterExtra', 'master-extra'],
      ['grandExtra', 'grand-extra'],
    ] as const) {
      const q = { ...DEFAULT_QUERY, tier };
      expect(queryToParams(q).get('szint')).toBe(param);
      expect(queryFromParams(queryToParams(q)).tier).toBe(tier);
    }
    expect(queryToParams(DEFAULT_QUERY).has('szint')).toBe(false);
    expect(queryFromParams(new URLSearchParams('szint=hibas')).tier).toBe('all');
  });
});
