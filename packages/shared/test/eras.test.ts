import { describe, expect, it } from 'vitest';
import { compareSetOrder, computeStats, eraOfSetCode, msSetDisplayName } from '../src/index.js';
import { makeCard } from './factory.js';

describe('Érák és setsorrend (T-MS-ERA-01)', () => {
  it('az éra a set kódjából jön', () => {
    expect(eraOfSetCode('SVP')).toBe('Scarlet & Violet');
    expect(eraOfSetCode('pre')).toBe('Scarlet & Violet');
    expect(eraOfSetCode('MEG')).toBe('Mega Evolution');
    expect(eraOfSetCode('XYZ')).toBeNull();
    expect(eraOfSetCode(null)).toBeNull();
  });

  it('a promó set neve elé kerül az éra neve, mást nem érint', () => {
    expect(msSetDisplayName('Promo', 'SVP')).toBe('Scarlet & Violet Promo');
    expect(msSetDisplayName('Promos', 'MEP')).toBe('Mega Evolution Promos');
    expect(msSetDisplayName('Scarlet & Violet Promos', 'SVP')).toBe('Scarlet & Violet Promos');
    expect(msSetDisplayName('Promo', 'XYZ')).toBe('Promo');
    expect(msSetDisplayName('Prismatic Evolutions', 'PRE')).toBe('Prismatic Evolutions');
  });

  it('a legújabb éra elöl, érán belül a legfrissebb set elöl, a promó az éra végén', () => {
    const sets = [
      { code: 'SVP', name: 'Scarlet & Violet Promo' },
      { code: 'SVI', name: 'Scarlet & Violet' },
      { code: 'MEG', name: 'Mega Evolution' },
      { code: 'PRE', name: 'Prismatic Evolutions' },
      { code: null, name: 'Ismeretlen' },
      { code: 'JTG', name: 'Journey Together' },
    ];
    const order = [...sets].sort(compareSetOrder).map((s) => s.name);
    expect(order).toEqual([
      'Mega Evolution',
      'Journey Together',
      'Prismatic Evolutions',
      'Scarlet & Violet',
      'Scarlet & Violet Promo',
      'Ismeretlen',
    ]);
  });

  it('a statisztika setjei éra szerint rendezettek, az éra és a kód rajtuk van', () => {
    const cards = [
      { ...makeCard({ setName: 'Scarlet & Violet', setCode: 'SVI' }), id: 1 },
      { ...makeCard({ setName: 'Mega Evolution', setCode: 'MEG' }), id: 2 },
    ];
    const stats = computeStats(cards, new Map());
    expect(stats.bySetTier.map((s) => [s.label, s.era])).toEqual([
      ['Mega Evolution', 'Mega Evolution'],
      ['Scarlet & Violet', 'Scarlet & Violet'],
    ]);
  });
});
