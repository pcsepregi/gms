import { describe, expect, it } from 'vitest';
import {
  POCKETS_PER_PAGE,
  binderOrder,
  binderPages,
  isPromoSet,
  normalizeSetCode,
  releaseDate,
} from '../src/index.js';
import { makeCard } from './factory.js';

const label = (c: { card: { language: { shortCode: string }; cardNumber: string } }) =>
  `${c.card.language.shortCode} ${c.card.cardNumber}`;

describe('releaseDate', () => {
  const at = (shortCode: string, setCode: string | null, setName = 'x') =>
    releaseDate({ setCode, setName, language: { shortCode } });

  it('a nyelv régiójának táblájából veszi a dátumot', () => {
    expect(at('EN', 'SVI')).toBe('2023-03-31');
    expect(at('JA', 'SVI')).toBe('2024-03-08'); // japán Battle Academy
    expect(at('KO', 'SV1S')).toBe('2023-03-15');
    expect(at('ID', 'SV3s')).toBe('2023-10-27');
    expect(at('ZHS', 'CSV5C')).toBe('2025-09-12');
  });

  it('a kódot kötőjel és kis-nagybetű nélkül veti össze', () => {
    expect(normalizeSetCode('sv-p')).toBe('SVP');
    expect(at('ZHS', 'SV-P')).toBe('2024-08-03');
  });

  it('thai és hagyományos kínai lapnál a japán dátum számít; thai T-végű kód is', () => {
    expect(at('ZHT', 'SV3')).toBe('2023-07-28');
    expect(at('TH', 'SVALT')).toBe('2023-01-20');
  });

  it('ha a kód nem egyezik, a szett neve dönt; végül más régió kódja', () => {
    expect(at('LA', 'SV10', 'Destined Rivals')).toBe('2025-05-30');
    expect(at('ID', 'SVC')).toBe('2023-03-24'); // indonézben nincs, japán
    expect(at('XX', 'OBF')).toBe('2023-08-11');
  });

  it('ismeretlen szettnél null', () => {
    expect(at('ZHS', 'SV-P1C', 'Special Deck')).toBeNull();
    expect(at('EN', null, 'Nincs ilyen')).toBeNull();
  });
});

describe('binderOrder', () => {
  it('nemzetközi blokk: szettek időrendben, lapszám, majd a nyelvek rögzített sorrendben', () => {
    const cards = [
      makeCard({ language: 'FR', setCode: 'OBF', cardNumber: '160/197' }),
      makeCard({ language: 'LA', setCode: 'SVI', cardNumber: '154/198' }),
      makeCard({ language: 'EN', setCode: 'OBF', cardNumber: '160/197' }),
      makeCard({ language: 'DE', setCode: 'SVI', cardNumber: '155/198', pokemon: 'Oinkologne' }),
      makeCard({ language: 'EN', setCode: 'SVI', cardNumber: '154/198' }),
      makeCard({ language: 'PT', setCode: 'SVI', cardNumber: '154/198' }),
      makeCard({ language: 'DE', setCode: 'SVI', cardNumber: '154/198' }),
    ];
    expect(binderOrder(cards).map(label)).toEqual([
      'EN 154/198',
      'DE 154/198',
      'PT 154/198',
      'LA 154/198',
      'DE 155/198',
      'EN 160/197',
      'FR 160/197',
    ]);
  });

  it('nyomási változatonként külön csoport, a finish sorrend szerint', () => {
    const normal = makeCard({ language: 'DE', setCode: 'SVI', cardNumber: '1/1' });
    const reverse = { ...makeCard({ language: 'EN', setCode: 'SVI', cardNumber: '1/1' }) };
    reverse.finish = { id: 2, name: 'Reverse Holo', description: null, msGrand: false };
    const en = makeCard({ language: 'EN', setCode: 'SVI', cardNumber: '1/1' });
    const order = binderOrder([reverse, normal, en], {
      finishOrder: new Map([
        [1, 1],
        [2, 2],
      ]),
    });
    expect(order.map((p) => p.card.id)).toEqual([en.id, normal.id, reverse.id]);
  });

  it('ázsiai blokk a nemzetközi után, nyelvenként külön, saját időrendben', () => {
    const cards = [
      makeCard({ language: 'KO', setCode: 'SV1S', cardNumber: '066/078' }),
      makeCard({ language: 'JA', setCode: 'SV3', cardNumber: '160/108' }),
      makeCard({ language: 'ID', setCode: 'SV1S', cardNumber: '066/078' }),
      makeCard({ language: 'JA', setCode: 'SV1S', cardNumber: '066/078' }),
      makeCard({ language: 'EN', setCode: 'JTG', cardNumber: '1/1' }),
      makeCard({ language: 'KO', setCode: 'SV3', cardNumber: '160/108' }),
    ];
    expect(binderOrder(cards).map(label)).toEqual([
      'EN 1/1',
      'JA 066/078',
      'JA 160/108',
      'KO 066/078',
      'KO 160/108',
      'ID 066/078',
    ]);
  });

  it('dátum nélküli szett a blokk végére kerül, dátum nélkül jelölve', () => {
    const unknown = makeCard({ language: 'ZHS', setCode: 'SV-P1C', setName: 'Special Deck' });
    const known = makeCard({ language: 'ZHS', setCode: 'CSV3C' });
    const order = binderOrder([unknown, known]);
    expect(order.map((p) => p.card.id)).toEqual([known.id, unknown.id]);
    expect(order[1]!.releaseDate).toBeNull();
  });

  it('a promók a nyelv végére kerülnek, a dátum nélküliek elé', () => {
    const promo = makeCard({ language: 'JA', setCode: 'SV-P', setName: 'SV-P Promotional cards' });
    const late = makeCard({ language: 'JA', setCode: 'SV4a', cardNumber: '1/1' });
    const early = makeCard({ language: 'JA', setCode: 'SV1S', cardNumber: '1/1' });
    const unknown = makeCard({ language: 'JA', setCode: 'XX', setName: 'Ismeretlen' });
    const ko = makeCard({ language: 'KO', setCode: 'SV1S' });
    const order = binderOrder([unknown, promo, ko, late, early]);
    expect(order.map((p) => p.card.id)).toEqual([early.id, late.id, promo.id, unknown.id, ko.id]);
    expect(order[2]!.promo).toBe(true);
  });

  it('promónak számít a név vagy a táblabeli promókód', () => {
    expect(isPromoSet({ setCode: 'SV-P', setName: 'Traditional Chinese SV-P' })).toBe(true);
    expect(isPromoSet({ setCode: null, setName: 'Scarlet & Violet Thai Promos' })).toBe(true);
    expect(isPromoSet({ setCode: 'SVP1', setName: 'ex Special Set' })).toBe(false);
    expect(isPromoSet({ setCode: 'SV1S', setName: 'Scarlet ex' })).toBe(false);
  });

  it('a két Pokémon egyben, lapszám szerint keveredik', () => {
    const cards = [
      makeCard({ pokemon: 'Oinkologne', language: 'EN', setCode: 'SVI', cardNumber: '155/198' }),
      makeCard({ pokemon: 'Lechonk', language: 'EN', setCode: 'SVI', cardNumber: '154/198' }),
      makeCard({ pokemon: 'Lechonk', language: 'EN', setCode: 'PAF', cardNumber: '170/091' }),
    ];
    expect(binderOrder(cards).map((p) => `${p.card.pokemon} ${p.card.setCode}`)).toEqual([
      'Lechonk SVI',
      'Oinkologne SVI',
      'Lechonk PAF',
    ]);
  });
});

describe('binderPages', () => {
  const many = (n: number, language: string) =>
    Array.from({ length: n }, (_, i) =>
      makeCard({ language, setCode: 'SV1S', cardNumber: `${i + 1}/78` }),
    );

  it('12 zsebes oldalak, az utolsó üres zsebekkel kitöltve', () => {
    const pages = binderPages(many(13, 'JA'));
    expect(pages).toHaveLength(2);
    expect(pages.map((p) => p.number)).toEqual([1, 2]);
    expect(pages[0]!.pockets.every(Boolean)).toBe(true);
    expect(pages[1]!.pockets).toHaveLength(POCKETS_PER_PAGE);
    expect(pages[1]!.pockets.filter(Boolean)).toHaveLength(1);
  });

  it('folyamatos módban a blokkok egymás után jönnek, egy oldalon több blokk is lehet', () => {
    const pages = binderPages([...many(5, 'JA'), ...many(5, 'KO')]);
    expect(pages).toHaveLength(1);
    expect(pages[0]!.blocks).toEqual(['JA', 'KO']);
  });

  it('új oldal blokkonként, ha kérik', () => {
    const pages = binderPages([...many(5, 'JA'), ...many(5, 'KO'), ...many(1, 'EN')], {
      newPagePerBlock: true,
    });
    expect(pages.map((p) => p.blocks)).toEqual([['intl'], ['JA'], ['KO']]);
    expect(pages[1]!.pockets.filter(Boolean)).toHaveLength(5);
  });

  it('üres listából nincs oldal', () => {
    expect(binderPages([])).toEqual([]);
  });
});
