/**
 * Felvételi terv: a TCGcollector lapjaiból (régió × variáns) az app sorai (nyelv × nyomási
 * változat). A nemzetközi lap a TCGcollectoron egy bejegyzés az összes európai nyelvre,
 * ezért nyelvenként külön sor lesz belőle.
 */
import { keyText, naturalKey } from '@gms/shared';
import type { Db } from '../db/open.js';
import type { TcCard, TcPokedex, TcRegion } from './parse.js';

/** Régió → az app nyelveinek rövid kódjai. Az első nyelv a TCGcollector képének nyelve. */
export const REGION_LANGUAGES: Readonly<Record<TcRegion, readonly string[]>> = {
  Intl: ['EN', 'DE', 'ES', 'FR', 'IT', 'PT'],
  JP: ['JA'],
  KR: ['KO'],
  CN: ['ZHS'],
  ID: ['ID'],
};

/**
 * TCGcollector variánsnév → a meglévő nyomási változat neve. Ami itt nincs, és név szerint
 * sem egyezik egy meglévővel, az új nyomási változatként, a TCGcollector nevével kerül be.
 */
export const VARIANT_ALIASES: Readonly<Record<string, string>> = {
  'non-holo': 'Normal',
  'normal holo': 'Holo',
  'poké ball reverse holo': 'Reverse Holo — Poké Ball',
  'master ball reverse holo': 'Reverse Holo — Master Ball',
  'eb games': 'Stamped – EB Games (Reverse Holo)',
  gamestop: 'Stamped – GameStop/Best Buy (Reverse Holo)',
  'best buy': 'Stamped – Best Buy (Reverse Holo)',
  'pokémon center': 'Stamped – Pokémon Center (Reverse Holo)',
  'scarlet & violet stamp': 'Stamped – Scarlet & Violet (Reverse Holo)',
};

export interface PlannedRow {
  tcId: number;
  languageId: number;
  languageCode: string;
  /** A TCGcollector képe ennek a sornak a saját nyelvén van-e. */
  imageExact: boolean;
  finishName: string;
  /** Meglévő nyomási változat, vagy `null`, ha újat kell felvenni. */
  finishId: number | null;
}

export interface ImportPlan {
  pokemon: string;
  dex: number;
  cards: TcCard[];
  rows: PlannedRow[];
  /** Kihagyott TCGcollector lapok (ismeretlen régió). */
  skippedCards: number;
  /** Már létező sorok (azonos Pokémon, szett, szám, változat, nyelv). */
  duplicates: number;
  newFinishes: string[];
  byLanguage: { shortCode: string; nameHu: string; rows: number }[];
  variantCount: number;
  /** A könyvjelző az összes régió kiválasztásával futott-e. */
  allRegions: boolean;
}

interface LangRow {
  id: number;
  short_code: string;
  name_hu: string;
  image_code: string | null;
  sort_order: number;
}

export function languagesByCode(db: Db): Map<string, LangRow> {
  const rows = db
    .prepare('SELECT id, short_code, name_hu, image_code, sort_order FROM language')
    .all() as LangRow[];
  return new Map(rows.map((r) => [r.short_code, r]));
}

/** Variánsnév → nyomási változat (meglévő id, vagy `null` és a felveendő név). */
export function finishResolver(
  db: Db,
  useAliases = true,
): (variant: string) => { id: number | null; name: string } {
  const finishes = db.prepare('SELECT id, name FROM finish').all() as {
    id: number;
    name: string;
  }[];
  const byKey = new Map(finishes.map((f) => [keyText(f.name), f]));
  return (variant) => {
    const direct = byKey.get(keyText(variant));
    if (direct) return direct;
    const alias = useAliases ? VARIANT_ALIASES[keyText(variant)] : undefined;
    const aliased = alias ? byKey.get(keyText(alias)) : undefined;
    return aliased ?? { id: null, name: variant };
  };
}

export function buildPlan(db: Db, pokemon: string, data: TcPokedex): ImportPlan {
  const langs = languagesByCode(db);
  const resolveFinish = finishResolver(db);
  const rows: PlannedRow[] = [];
  const keys = new Set<string>();
  const existing = new Set(
    (db.prepare('SELECT natural_key FROM card').all() as { natural_key: string }[]).map(
      (r) => r.natural_key,
    ),
  );
  let duplicates = 0;
  let skippedCards = 0;
  const newFinishes = new Set<string>();
  const cards: TcCard[] = [];
  let variantCount = 0;

  for (const card of data.cards) {
    const codes = card.region ? REGION_LANGUAGES[card.region] : null;
    const variants = card.variants.length ? card.variants : ['Normal'];
    if (!codes || !card.cardNumber || !card.setName) {
      skippedCards++;
      continue;
    }
    cards.push(card);
    variantCount += variants.length;
    for (const variant of variants) {
      const finish = resolveFinish(variant);
      for (const [i, code] of codes.entries()) {
        const lang = langs.get(code);
        if (!lang) continue;
        // Új nyomási változatnál a kulcs ideiglenes (a névvel); ütközni csak egymással tud.
        const key =
          finish.id !== null
            ? naturalKey({
                pokemon,
                setName: card.setName,
                cardNumber: card.cardNumber,
                finishId: finish.id,
                languageId: lang.id,
              })
            : `new|${keyText(finish.name)}|${keyText(card.setName)}|${keyText(card.cardNumber)}|${lang.id}`;
        if (existing.has(key) || keys.has(key)) {
          duplicates++;
          continue;
        }
        keys.add(key);
        if (finish.id === null) newFinishes.add(finish.name);
        rows.push({
          tcId: card.id,
          languageId: lang.id,
          languageCode: code,
          imageExact: i === 0,
          finishName: finish.name,
          finishId: finish.id,
        });
      }
    }
  }

  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.languageCode, (counts.get(r.languageCode) ?? 0) + 1);
  const byLanguage = [...counts]
    .map(([code, n]) => ({ code, n, lang: langs.get(code)! }))
    .sort((a, b) => a.lang.sort_order - b.lang.sort_order)
    .map(({ code, n, lang }) => ({ shortCode: code, nameHu: lang.name_hu, rows: n }));

  return {
    pokemon,
    dex: data.dex,
    cards,
    rows,
    skippedCards,
    duplicates,
    newFinishes: [...newFinishes],
    byLanguage,
    variantCount,
    allRegions: data.allRegions,
  };
}
