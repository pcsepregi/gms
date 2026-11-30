import { computeStats } from '@gms/shared';
import type {
  Card,
  Finish,
  ImageStatus,
  ImportSummary,
  Language,
  Lookups,
  Stats,
} from '@gms/shared';
import type { Db } from './db/open.js';
import { getMeta } from './db/meta.js';
import { GMS, type Collection } from './collection.js';

interface CardRow {
  id: number;
  display_id: string;
  owned: number;
  on_the_way: number;
  pokemon: string;
  set_name: string;
  set_code: string | null;
  card_number: string;
  note: string;
  image_file: string | null;
  image_status: ImageStatus;
  image_lang_id: number | null;
  image_lang_name_hu: string | null;
  created_at: string;
  updated_at: string;
  finish_id: number;
  finish_name: string;
  finish_description: string | null;
  finish_ms_grand: number;
  language_id: number;
  language_name: string;
  language_name_hu: string;
  language_short_code: string;
  language_sort_order: number;
}

const cardSelect = (col: Collection) => `
  SELECT c.id, c.display_id, c.owned, c.on_the_way, c.pokemon, c.set_name, c.set_code, c.card_number, c.note,
         c.image_file, c.image_status, c.image_lang_id, il.name_hu AS image_lang_name_hu, c.created_at, c.updated_at,
         f.id AS finish_id, f.name AS finish_name, f.description AS finish_description, f.ms_grand AS finish_ms_grand,
         l.id AS language_id, l.name AS language_name, l.name_hu AS language_name_hu,
         l.short_code AS language_short_code, l.sort_order AS language_sort_order
  FROM ${col.table} c
  JOIN finish f ON f.id = c.finish_id
  JOIN language l ON l.id = c.language_id
  LEFT JOIN language il ON il.id = c.image_lang_id`;

function toCard(r: CardRow): Card {
  return {
    id: r.id,
    displayId: r.display_id,
    owned: r.owned === 1,
    // Megvan lapnál nem lehet úton (a jelölés törlődik); védekezésként itt is.
    onTheWay: r.owned === 0 && r.on_the_way === 1,
    pokemon: r.pokemon,
    setName: r.set_name,
    setCode: r.set_code,
    cardNumber: r.card_number,
    finish: {
      id: r.finish_id,
      name: r.finish_name,
      description: r.finish_description,
      msGrand: r.finish_ms_grand === 1,
    },
    language: {
      id: r.language_id,
      name: r.language_name,
      nameHu: r.language_name_hu,
      shortCode: r.language_short_code,
      sortOrder: r.language_sort_order,
    },
    note: r.note,
    image: {
      status: r.image_status,
      url: r.image_file ? `/api/images/${encodeURIComponent(r.image_file)}` : null,
      thumbUrl: r.image_file
        ? `/api/images/${encodeURIComponent(r.image_file.replace(/\.webp$/u, '-thumb.webp'))}`
        : null,
      languageId: r.image_lang_id,
      languageNameHu: r.image_lang_name_hu,
    },
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function listCards(db: Db, col: Collection = GMS): Card[] {
  return (db.prepare(`${cardSelect(col)} ORDER BY c.id`).all() as CardRow[]).map(toCard);
}

export function getCard(db: Db, id: number, col: Collection = GMS): Card | null {
  const row = db.prepare(`${cardSelect(col)} WHERE c.id = ?`).get(id) as CardRow | undefined;
  return row ? toCard(row) : null;
}

export function getLookups(db: Db, col: Collection = GMS): Lookups {
  const languages = (
    db
      .prepare(
        `SELECT id, name, name_hu, short_code, image_code, sort_order FROM language
         ORDER BY sort_order, id`,
      )
      .all() as {
      id: number;
      name: string;
      name_hu: string;
      short_code: string;
      image_code: string | null;
      sort_order: number;
    }[]
  ).map((l): Language => ({
    id: l.id,
    name: l.name,
    nameHu: l.name_hu,
    shortCode: l.short_code,
    imageCode: l.image_code,
    sortOrder: l.sort_order,
  }));
  const finishes = (
    db
      .prepare(
        'SELECT id, name, description, sort_order, ms_grand FROM finish ORDER BY sort_order, id',
      )
      .all() as {
      id: number;
      name: string;
      description: string | null;
      sort_order: number;
      ms_grand: number;
    }[]
  ).map((f): Finish => ({
    id: f.id,
    name: f.name,
    description: f.description,
    sortOrder: f.sort_order,
    msGrand: f.ms_grand === 1,
  }));
  const pokemon = (
    db
      .prepare(`SELECT DISTINCT pokemon FROM ${col.table} ORDER BY pokemon COLLATE NOCASE`)
      .all() as { pokemon: string }[]
  ).map((r) => r.pokemon);

  const setRows = db
    .prepare(
      `SELECT set_name, set_code FROM ${col.table} GROUP BY set_name, set_code
       ORDER BY set_name COLLATE NOCASE, set_code`,
    )
    .all() as { set_name: string; set_code: string | null }[];
  const sets = new Map<string, string[]>();
  for (const r of setRows) {
    const codes = sets.get(r.set_name) ?? [];
    if (r.set_code) codes.push(r.set_code);
    sets.set(r.set_name, codes);
  }

  return {
    languages,
    finishes,
    pokemon,
    sets: [...sets].map(([name, codes]) => ({ name, codes })),
  };
}

export function getImportSummary(db: Db): ImportSummary | null {
  const raw = getMeta(db, 'import_summary');
  return raw ? (JSON.parse(raw) as ImportSummary) : null;
}

/**
 * Megvan / nincs meg jelölés (S-20). Idempotens: ha az érték nem változik, semmi
 * sem íródik, így az `owned_changed_at` csak valódi változáskor frissül.
 */
export function setOwned(
  db: Db,
  id: number,
  owned: boolean,
  now = new Date(),
  col: Collection = GMS,
): Card | null {
  const ts = now.toISOString();
  db.prepare(
    `UPDATE ${col.table} SET owned = @owned, owned_changed_at = @ts, updated_at = @ts,
            on_the_way = CASE WHEN @owned = 1 THEN 0 ELSE on_the_way END
     WHERE id = @id AND owned <> @owned`,
  ).run({ id, owned: owned ? 1 : 0, ts });
  return getCard(db, id, col);
}

export class OnTheWayError extends Error {}

/**
 * "Úton" jelölés (megrendelve, még nem érkezett meg). Idempotens; megvan lapra nem állítható
 * igazra (előbb az érkezést kell jelölni, azaz a "megvan" törli az "úton" jelölést).
 */
export function setOnTheWay(
  db: Db,
  id: number,
  onTheWay: boolean,
  now = new Date(),
  col: Collection = GMS,
): Card | null {
  const card = getCard(db, id, col);
  if (!card) return null;
  if (onTheWay && card.owned) throw new OnTheWayError('A megvan jelölésű lap nem lehet úton.');
  db.prepare(
    `UPDATE ${col.table} SET on_the_way = @v, updated_at = @ts WHERE id = @id AND on_the_way <> @v`,
  ).run({ id, v: onTheWay ? 1 : 0, ts: now.toISOString() });
  return getCard(db, id, col);
}

/** Dashboard statisztikák (S-30…S-33); az importált lapoknak nincs `owned_changed_at`-juk. */
export function getStats(db: Db, col: Collection = GMS): Stats {
  const changed = new Map(
    (
      db
        .prepare(
          `SELECT id, owned_changed_at FROM ${col.table} WHERE owned = 1 AND owned_changed_at IS NOT NULL`,
        )
        .all() as { id: number; owned_changed_at: string }[]
    ).map((r) => [r.id, r.owned_changed_at]),
  );
  const stats = computeStats(listCards(db, col), changed);
  if (col.id === 'ms') {
    const logos = new Map(
      (
        db.prepare('SELECT name, logo_file FROM ms_set WHERE logo_file IS NOT NULL').all() as {
          name: string;
          logo_file: string;
        }[]
      ).map((r) => [r.name, `/api/images/${encodeURIComponent(r.logo_file)}`]),
    );
    for (const s of stats.bySetTier) s.logoUrl = logos.get(s.label) ?? null;
  }
  return stats;
}
