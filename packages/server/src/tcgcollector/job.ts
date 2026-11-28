/**
 * Új Pokémon felvétele a TCGcollectorból, háttérben (egyszerre egy). Lépések:
 * 1. a lapok saját oldalai (szettkód, nagy kép), 2. a sorok mentése egy tranzakcióban,
 * 3. a képek letöltése. A 2. lépésig semmi nem kerül az adatbázisba; ha a 3. lépésben egy
 * kép nem jön le, a sor a szokásos képkeresőhöz kerül.
 */
import type { PokemonImportStatus } from '@gms/shared';
import { naturalKey } from '@gms/shared';
import type { Db } from '../db/open.js';
import { refreshDisplayIds } from '../editing.js';
import { NetworkError, type Http } from '../images/http.js';
import { storeImage } from '../images/store.js';
import type { ImageCollector } from '../images/collector.js';
import { cardPageUrl, parseCardPage, type TcCardPage } from './parse.js';
import type { ImportPlan } from './plan.js';

export interface JobOptions {
  db: Db;
  imagesDir: string;
  http: Http;
  collector?: ImageCollector | null;
  log?: (msg: string, extra?: object) => void;
  now?: () => Date;
}

const IDLE: PokemonImportStatus = {
  state: 'idle',
  pokemon: null,
  phase: null,
  done: 0,
  total: 0,
  created: 0,
  imagesOk: 0,
  imagesMissing: 0,
  setCodesMissing: 0,
  message: null,
};

export class PokemonImportJob {
  private status: PokemonImportStatus = { ...IDLE };
  private running: Promise<void> | null = null;
  private readonly now: () => Date;

  constructor(private readonly o: JobOptions) {
    this.now = o.now ?? (() => new Date());
  }

  get current(): PokemonImportStatus {
    return { ...this.status };
  }

  isRunning(): boolean {
    return this.running !== null;
  }

  /** Megvárja a futó felvételt (tesztekhez). */
  async idle(): Promise<void> {
    while (this.running) await this.running;
  }

  /** Elindítja a felvételt; ha már fut egy, `false`. */
  start(plan: ImportPlan): boolean {
    if (this.running) return false;
    this.status = {
      ...IDLE,
      state: 'running',
      pokemon: plan.pokemon,
      phase: 'details',
      total: plan.cards.length,
    };
    this.running = this.run(plan)
      .catch((err: Error) => {
        this.o.log?.('pokémon felvétel hiba', { pokemon: plan.pokemon, error: err.message });
        this.status = { ...this.status, state: 'error', message: err.message };
      })
      .finally(() => {
        this.o.collector?.release(plan.pokemon);
        this.o.collector?.kick();
        this.running = null;
      });
    return true;
  }

  private async run(plan: ImportPlan): Promise<void> {
    const { db } = this.o;
    // 1. A lapok saját oldalai: szettkód és nagy kép.
    const pages = new Map<number, TcCardPage | null>();
    for (const card of plan.cards) {
      let page: TcCardPage | null = null;
      try {
        const html = await this.o.http.text(cardPageUrl(card.id), 8 * 1024 * 1024);
        page = html ? parseCardPage(html) : null;
      } catch (err) {
        if (err instanceof NetworkError) {
          throw new Error(
            'Nem érem el a TCGcollectort (nincs internet?). Semmi nem került be, próbáld újra később.',
            { cause: err },
          );
        }
        this.o.log?.('tcgcollector lapoldal hiba', { id: card.id, error: (err as Error).message });
      }
      if (!page?.setCode) this.status.setCodesMissing++;
      pages.set(card.id, page);
      this.status.done++;
    }

    // 2. Mentés egy tranzakcióban; a képgyűjtő addig nem nyúl ezekhez a sorokhoz.
    this.status = { ...this.status, phase: 'saving', done: 0, total: plan.rows.length };
    this.o.collector?.hold(plan.pokemon);
    const ts = this.now().toISOString();
    const rowIds = new Map<number, { id: number; exact: boolean }[]>();
    db.transaction(() => {
      const exists = db
        .prepare('SELECT 1 FROM card WHERE pokemon = ? COLLATE NOCASE LIMIT 1')
        .get(plan.pokemon);
      if (exists) throw new Error(`Ez a Pokémon már szerepel a gyűjteményben: ${plan.pokemon}`);
      const finishIds = new Map<string, number>();
      const addFinish = db.prepare(
        `INSERT INTO finish (name, description, sort_order)
         VALUES (?, 'TCGcollector variáns', (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM finish))`,
      );
      const findFinish = db.prepare('SELECT id FROM finish WHERE name = ?');
      const insert = db.prepare(
        `INSERT OR IGNORE INTO card (owned, pokemon, set_name, set_code, card_number, finish_id,
                                     language_id, note, display_id, image_status, created_at,
                                     updated_at, natural_key)
         VALUES (0, @pokemon, @setName, @setCode, @cardNumber, @finishId, @languageId, @note, '',
                 'pending', @ts, @ts, @key)`,
      );
      const saveTc = db.prepare(
        `INSERT INTO tcgcollector_card (tc_id, pokemon, region, set_name, set_code, card_number,
                                        image_url, fetched_at)
         VALUES (@id, @pokemon, @region, @setName, @setCode, @cardNumber, @image, @ts)
         ON CONFLICT(tc_id) DO UPDATE SET pokemon = excluded.pokemon, region = excluded.region,
           set_name = excluded.set_name, set_code = excluded.set_code,
           card_number = excluded.card_number, image_url = excluded.image_url,
           fetched_at = excluded.fetched_at`,
      );
      const byId = new Map(plan.cards.map((c) => [c.id, c]));
      for (const card of plan.cards) {
        const page = pages.get(card.id);
        saveTc.run({
          id: card.id,
          pokemon: plan.pokemon,
          region: card.region,
          setName: card.setName,
          setCode: page?.setCode ?? null,
          cardNumber: card.cardNumber,
          image: page?.image ?? card.image,
          ts,
        });
      }
      for (const row of plan.rows) {
        const card = byId.get(row.tcId)!;
        let finishId = row.finishId ?? finishIds.get(row.finishName);
        if (finishId === undefined) {
          const found = findFinish.get(row.finishName) as { id: number } | undefined;
          finishId = found?.id ?? Number(addFinish.run(row.finishName).lastInsertRowid);
          finishIds.set(row.finishName, finishId);
        }
        const fields = {
          pokemon: plan.pokemon,
          setName: card.setName,
          setCode: pages.get(card.id)?.setCode ?? null,
          cardNumber: card.cardNumber,
          finishId,
          languageId: row.languageId,
        };
        const res = insert.run({
          ...fields,
          note: `Forrás: ${cardPageUrl(card.id)}`,
          ts,
          key: naturalKey(fields),
        });
        if (res.changes === 0) continue;
        const list = rowIds.get(card.id) ?? [];
        list.push({ id: Number(res.lastInsertRowid), exact: row.imageExact });
        rowIds.set(card.id, list);
        this.status.created++;
        this.status.done++;
      }
      refreshDisplayIds(db);
    })();

    // 3. Képek: lapunként egyszer letöltve, minden sorához eltárolva.
    this.status = { ...this.status, phase: 'images', done: 0, total: plan.cards.length };
    const fallbackLang = (
      db.prepare(`SELECT id FROM language WHERE short_code = 'EN'`).get() as
        { id: number } | undefined
    )?.id;
    const setImage = db.prepare(
      `UPDATE card SET image_status = @status, image_file = @file, image_lang_id = @lang,
              image_source = @source, image_checked_at = @ts
       WHERE id = @id AND image_status = 'pending'`,
    );
    for (const card of plan.cards) {
      const rows = rowIds.get(card.id) ?? [];
      const url = pages.get(card.id)?.image ?? card.image;
      let bytes: Buffer | null = null;
      if (rows.length && url) {
        try {
          bytes = await this.o.http.bytes(url);
        } catch (err) {
          this.o.log?.('tcgcollector kép hiba', { id: card.id, error: (err as Error).message });
        }
      }
      for (const row of rows) {
        const file = bytes ? await storeImage(this.o.imagesDir, row.id, bytes) : null;
        if (!file) {
          this.status.imagesMissing++;
          continue;
        }
        setImage.run({
          id: row.id,
          status: row.exact ? 'exact' : 'fallback',
          file,
          lang: row.exact ? null : (fallbackLang ?? null),
          source: cardPageUrl(card.id),
          ts: this.now().toISOString(),
        });
        this.status.imagesOk++;
      }
      this.status.done++;
    }
    this.status = { ...this.status, state: 'done', phase: null };
  }
}
