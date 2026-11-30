import { describe, expect, it } from 'vitest';
import { cardTextLine, formatCardsText, textFileName, textStatus } from '../src/text-export.js';
import { makeCard } from './factory.js';

describe('szöveges export (S-69)', () => {
  it('állapot: megvan, úton, hiányzik', () => {
    expect(textStatus({ owned: true, onTheWay: false })).toBe('Megvan');
    expect(textStatus({ owned: false, onTheWay: true })).toBe('Úton');
    expect(textStatus({ owned: false, onTheWay: false })).toBe('Hiányzik');
  });

  it('egy kártya egy sor, ` | ` elválasztóval, kitöltés nélkül', () => {
    const c = makeCard({
      pokemon: 'Pokemon A',
      setName: 'Set One',
      setCode: 'S1',
      cardNumber: '007/100',
      finish: 'Reverse Holo',
      language: 'DE',
    });
    expect(cardTextLine(c)).toBe(
      '- Pokemon A | Set One (S1) | 007/100 | Reverse Holo | Német | Hiányzik',
    );
  });

  it('setkód nélkül nincs zárójel; a megjegyzés nem kerül a szövegbe', () => {
    const c = makeCard({ setCode: null, owned: true, note: 'Titkos megjegyzés\nmásodik sor' });
    const line = cardTextLine(c);
    expect(line).not.toContain('(');
    expect(line).not.toContain('\n');
    expect(line).not.toContain('megjegyzés');
    expect(line.endsWith('| Megvan')).toBe(true);
  });

  it('fejléc: dátum, darabszámok, szűrők; a kártyák a kapott sorrendben', () => {
    const a = makeCard({ pokemon: 'Zeta', owned: true });
    const b = makeCard({ pokemon: 'Alfa', onTheWay: true });
    const c = makeCard({ pokemon: 'Béta' });
    const text = formatCardsText([a, b, c], { date: '2026-11-30', filters: ['Nyelv: Német'] });
    const lines = text.split('\n');
    expect(lines[1]).toBe('2026-11-30 · 3 kártya, ebből 2 hiányzik, 1 úton');
    expect(lines[2]).toBe('Szűrők: Nyelv: Német');
    expect(lines[3]).toBe('');
    expect(lines.slice(4, 7).map((l) => l.split(' | ')[0])).toEqual(['- Zeta', '- Alfa', '- Béta']);
    expect(text.endsWith('\n')).toBe(true);
  });

  it('szűrő nélkül nincs Szűrők sor, úton nélkül nincs úton szám', () => {
    const text = formatCardsText([makeCard()], { date: '2026-11-30' });
    expect(text).not.toContain('Szűrők');
    expect(text).not.toContain('úton');
  });

  it('fájlnév: ékezet nélkül, biztonságos karakterekkel', () => {
    expect(textFileName('hianylista de', '2026-11-30')).toBe('GMS-hianylista-de-2026-11-30.txt');
    expect(textFileName('Őrült / név', '2026-11-30')).toBe('GMS-orult-nev-2026-11-30.txt');
    expect(textFileName(undefined, '2026-11-30')).toBe('GMS-lista-2026-11-30.txt');
  });
});
