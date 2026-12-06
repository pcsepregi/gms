/**
 * Érák (sorozatok) és a setek rendezése az MS Áttekintéshez. Az éra a set kódjából jön
 * (a megjelenési dátumok táblájában szereplő setekre); ismeretlen kódnál nincs éra.
 * Új set felvételéhez elég a kódját a megfelelő éra listájához írni.
 */
import { isPromoSet, normalizeSetCode, releaseDate } from './release-dates.js';

export interface Era {
  name: string;
  /** A sorozat set-kódjai. */
  codes: readonly string[];
}

/** Időrendben, a legrégebbitől. */
export const ERAS: readonly Era[] = [
  { name: 'Sword & Shield', codes: ['CRZ', 'SIT'] },
  {
    name: 'Scarlet & Violet',
    codes: [
      'SVI',
      'SVE',
      'SVP',
      'PAL',
      'OBF',
      'MEW',
      'PAR',
      'PAF',
      'TEF',
      'TWM',
      'SFA',
      'SCR',
      'SSP',
      'PRE',
      'JTG',
      'DRI',
      'BLK',
      'WHT',
    ],
  },
  {
    name: 'Mega Evolution',
    codes: ['MEG', 'MEE', 'MEP', 'PFL', 'ASC', 'POR', 'CRI', 'PBL', '30C', 'DLR', 'FLO'],
  },
];

const ERA_BY_CODE = new Map(ERAS.flatMap((e) => e.codes.map((c) => [normalizeSetCode(c), e.name])));

/** A set éra neve a kódja alapján, vagy `null`. */
export function eraOfSetCode(code: string | null | undefined): string | null {
  return code ? (ERA_BY_CODE.get(normalizeSetCode(code)) ?? null) : null;
}

/**
 * Az MS-ben megjelenített setnév: a promó setek általános neve („Promo”) elé kerül az éra
 * neve („Scarlet & Violet Promo”); más setnél és ismeretlen éránál a név változatlan.
 */
export function msSetDisplayName(name: string, code: string | null | undefined): string {
  const era = eraOfSetCode(code);
  if (!era || !isPromoSet({ setCode: null, setName: name })) return name;
  return name.toLowerCase().includes(era.toLowerCase()) ? name : `${era} ${name}`;
}

/** Egy set rendezéséhez: éra indexe (újabb = nagyobb, ismeretlen = -1) és megjelenési dátum. */
export function setOrderKey(
  code: string | null | undefined,
  name: string,
): { eraIndex: number; promo: boolean; date: string } {
  const era = eraOfSetCode(code);
  const date =
    releaseDate({ setCode: code ?? null, setName: name, language: { shortCode: 'EN' } }) ?? '';
  return {
    eraIndex: ERAS.findIndex((e) => e.name === era),
    promo: isPromoSet({ setCode: code ?? null, setName: name }),
    date,
  };
}

/**
 * A setek sorrendje: a legújabb éra elöl, érán belül a legfrissebb set elöl, a promó set
 * az éra végén; az ismeretlen éra a lista végén.
 */
export function compareSetOrder(
  a: { code: string | null; name: string },
  b: { code: string | null; name: string },
): number {
  const x = setOrderKey(a.code, a.name);
  const y = setOrderKey(b.code, b.name);
  if (x.eraIndex !== y.eraIndex) return y.eraIndex - x.eraIndex;
  if (x.promo !== y.promo) return x.promo ? 1 : -1;
  if (x.date !== y.date) return x.date < y.date ? 1 : -1;
  return a.name.localeCompare(b.name, 'hu');
}
