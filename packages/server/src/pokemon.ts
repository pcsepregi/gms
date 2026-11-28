/**
 * Pokémonok kezelése: a felvett Pokémonok listája, felvétel a TCGcollectorból (előnézet és
 * indítás) és egy Pokémon összes lapjának törlése mentés után.
 */
import type { PokemonImportPreview, PokemonSummary } from '@gms/shared';
import type { Config } from './config.js';
import type { Db } from './db/open.js';
import { EditError, refreshDisplayIds } from './editing.js';
import { removeImageFiles } from './images/store.js';
import { findPokemon } from './pokedex.js';
import { parsePayload, TcParseError, TC_REGIONS } from './tcgcollector/parse.js';
import { buildPlan, type ImportPlan } from './tcgcollector/plan.js';

/** A törlés második megerősítésének szövege (pontosan így kell beírni). */
export const DELETE_CONFIRM_TEXT = 'TÖRÖLHETŐ';

/** Lapoldal + kép lapanként, egy kérés másodpercenként. */
const SECONDS_PER_CARD = 2;

export function listPokemon(db: Db): PokemonSummary[] {
  return (
    db
      .prepare(
        `SELECT pokemon AS name, COUNT(*) AS cards, SUM(owned) AS owned
         FROM card GROUP BY pokemon ORDER BY pokemon COLLATE NOCASE`,
      )
      .all() as PokemonSummary[]
  ).map((p) => ({ ...p, owned: Number(p.owned ?? 0) }));
}

export function pokemonExists(db: Db, name: string): string | null {
  const row = db
    .prepare('SELECT pokemon FROM card WHERE pokemon = ? COLLATE NOCASE LIMIT 1')
    .get(name.trim()) as { pokemon: string } | undefined;
  return row?.pokemon ?? null;
}

/**
 * A felvétel terve a beillesztett könyvjelző-szövegből. Hiba: ismeretlen név (400),
 * már felvett Pokémon (409 EXISTS), hibás vagy más Pokémonhoz tartozó szöveg (400).
 */
export function planPokemonImport(db: Db, rawName: unknown, rawData: unknown): ImportPlan {
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  const entry = findPokemon(name);
  if (!entry) {
    throw new EditError(400, 'VALIDATION', 'Válassz egy Pokémont a listából.', {
      pokemon: 'Ismeretlen Pokémon-név.',
    });
  }
  const existing = pokemonExists(db, entry.en);
  if (existing) {
    throw new EditError(409, 'EXISTS', `Ez a Pokémon már szerepel a gyűjteményben: ${existing}`);
  }
  if (typeof rawData !== 'string' || !rawData.trim()) {
    throw new EditError(400, 'VALIDATION', 'Illeszd be a könyvjelző által kimásolt szöveget.', {
      data: 'Hiányzik a beillesztett szöveg.',
    });
  }
  let data;
  try {
    data = parsePayload(rawData);
  } catch (err) {
    if (err instanceof TcParseError) {
      throw new EditError(400, 'VALIDATION', err.message, { data: err.message });
    }
    throw err;
  }
  if (data.dex !== entry.dex) {
    throw new EditError(
      400,
      'VALIDATION',
      `A beillesztett lista nem ${entry.en} lapjait tartalmazza (Pokédex #${data.dex}). Nyisd meg a(z) ${entry.en} oldalát, és kattints ott a könyvjelzőre.`,
      { data: 'Másik Pokémon listája.' },
    );
  }
  const plan = buildPlan(db, entry.en, data);
  if (!plan.rows.length) {
    throw new EditError(400, 'VALIDATION', 'A beillesztett listában nincs felvehető lap.', {
      data: 'Nincs felvehető lap.',
    });
  }
  return plan;
}

export function previewOf(plan: ImportPlan): PokemonImportPreview {
  const byRegion = TC_REGIONS.map((region) => ({
    region,
    cards: plan.cards.filter((c) => c.region === region).length,
  })).filter((r) => r.cards > 0);
  return {
    pokemon: plan.pokemon,
    dex: plan.dex,
    cards: plan.cards.length,
    variants: plan.variantCount,
    rows: plan.rows.length,
    byRegion,
    byLanguage: plan.byLanguage,
    newFinishes: plan.newFinishes,
    skippedCards: plan.skippedCards,
    allRegions: plan.allRegions,
    estimatedSeconds: plan.cards.length * SECONDS_PER_CARD,
  };
}

export interface DeleteResult {
  pokemon: string;
  deleted: number;
  backupFile: string;
}

/**
 * Egy Pokémon összes lapjának törlése. Előtte mentés a szokásos helyre (OneDrive GMS
 * mappa); ha a mentés nem sikerül, semmit nem töröl, és a hibát az okkal együtt adja vissza.
 */
export async function deletePokemon(
  db: Db,
  config: Config,
  rawName: unknown,
  confirm: unknown,
  backup: () => Promise<{ file: string }>,
): Promise<DeleteResult> {
  if (confirm !== DELETE_CONFIRM_TEXT) {
    throw new EditError(400, 'VALIDATION', `A törléshez írd be pontosan: ${DELETE_CONFIRM_TEXT}`, {
      confirm: 'Nem egyezik.',
    });
  }
  const name = typeof rawName === 'string' ? pokemonExists(db, rawName) : null;
  if (!name) throw new EditError(404, 'NOT_FOUND', 'Nincs ilyen Pokémon a gyűjteményben.');

  let file: string;
  try {
    ({ file } = await backup());
  } catch (err) {
    throw new EditError(
      500,
      'BACKUP_FAILED',
      `A mentés nem sikerült, ezért nem töröltem semmit. Ok: ${(err as Error).message}`,
    );
  }

  const images = db.transaction(() => {
    const files = (
      db.prepare('SELECT image_file FROM card WHERE pokemon = ?').all(name) as {
        image_file: string | null;
      }[]
    ).map((r) => r.image_file);
    const deleted = db.prepare('DELETE FROM card WHERE pokemon = ?').run(name).changes;
    db.prepare('DELETE FROM tcgcollector_card WHERE pokemon = ? COLLATE NOCASE').run(name);
    refreshDisplayIds(db);
    return { files, deleted };
  })();
  for (const f of images.files) removeImageFiles(config.imagesDir, f);
  return { pokemon: name, deleted: images.deleted, backupFile: file };
}
