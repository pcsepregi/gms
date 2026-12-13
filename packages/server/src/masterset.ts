/**
 * MS (Masterset): angol set-masterset-ek. Egy set felvétele a TCGcollector set-oldaláról
 * (előnézet, háttérben futó felvétel) és egy set törlése mentés után. A lapok az `ms_card`
 * táblába kerülnek, a GMS lapjaitól teljesen elkülönítve.
 */
import { keyText, msSetDisplayName, naturalKey } from '@gms/shared';
import type {
  SetImportPreview,
  SetImportStatus,
  SetSummary,
  SetSyncGoneRow,
  SetSyncPreview,
} from '@gms/shared';
import type { Config } from './config.js';
import type { Db } from './db/open.js';
import { MS } from './collection.js';
import { EditError, refreshDisplayIds } from './editing.js';
import { NetworkError, type Http } from './images/http.js';
import { removeImageFiles, storeImage, storeSetLogo } from './images/store.js';
import {
  cardPageUrl,
  parseCardPage,
  parseSetLogo,
  parseSetPayload,
  setPageUrl,
  TcParseError,
  type TcCard,
  type TcCardPage,
  type TcSet,
} from './tcgcollector/parse.js';
import { finishResolver, languagesByCode } from './tcgcollector/plan.js';

export const DELETE_CONFIRM_TEXT = 'TÖRÖLHETŐ';
const SECONDS_PER_CARD = 2;

export interface SetPlanRow {
  tcId: number;
  finishName: string;
  finishId: number | null;
  /** A TCGcollector-gyűjteményben megvan-e ez a variáns (angolul). */
  owned: boolean;
}

export interface SetPlan {
  tcSetId: number;
  setName: string;
  /** A set logója a könyvjelző adatából (ha volt). */
  logoUrl: string | null;
  cards: TcCard[];
  rows: SetPlanRow[];
  skippedCards: number;
  duplicates: number;
  newFinishes: string[];
  variantCount: number;
  intl: boolean;
  languageId: number;
  /** A beérkező adat összes természetes kulcsa (meglévők és újak), a szinkron „eltűnt” lapjaihoz. */
  incomingKeys: Set<string>;
  /** Szinkronnál a már felvett set; ilyenkor a set nem jön létre újra, és a logóhoz sem nyúlunk. */
  syncSet?: { id: number; name: string; code: string | null };
}

export function listSets(db: Db): SetSummary[] {
  return (
    db
      .prepare(
        `SELECT s.id, s.name, s.code, s.logo_file, s.tc_id,
                (SELECT COUNT(*) FROM ms_card c WHERE c.set_name = s.name) AS cards,
                (SELECT COALESCE(SUM(c.owned), 0) FROM ms_card c WHERE c.set_name = s.name) AS owned
         FROM ms_set s ORDER BY s.imported_at, s.id`,
      )
      .all() as (Omit<SetSummary, 'logoUrl' | 'tcUrl'> & {
      logo_file: string | null;
      tc_id: number;
    })[]
  ).map(({ logo_file, tc_id, ...r }) => ({
    ...r,
    tcUrl: setPageUrl(tc_id),
    owned: Number(r.owned),
    logoUrl: logo_file ? `/api/images/${encodeURIComponent(logo_file)}` : null,
  }));
}

export function buildSetPlan(db: Db, set: TcSet): SetPlan {
  const lang = languagesByCode(db).get('EN');
  if (!lang) throw new EditError(500, 'INTERNAL', 'Hiányzik az angol nyelv az adatbázisból.');
  // Az MS a TCGcollector variánsneveit követi, a GMS-es átnevezések nélkül.
  const resolveFinish = finishResolver(db, false);
  const existing = new Set(
    (db.prepare('SELECT natural_key FROM ms_card').all() as { natural_key: string }[]).map(
      (r) => r.natural_key,
    ),
  );
  const rows: SetPlanRow[] = [];
  const cards: TcCard[] = [];
  const keys = new Set<string>();
  const incomingKeys = new Set<string>();
  const newFinishes = new Set<string>();
  let skippedCards = 0;
  let duplicates = 0;
  let variantCount = 0;
  const setName = set.cards.find((c) => c.setName)?.setName || set.setName;

  for (const card of set.cards) {
    if (card.region !== 'Intl' || !card.cardNumber || !card.setName) {
      skippedCards++;
      continue;
    }
    cards.push(card);
    const variants = card.variants.length ? card.variants : ['Normal'];
    variantCount += variants.length;
    for (const variant of variants) {
      const finish = resolveFinish(variant);
      const key =
        finish.id !== null
          ? MS.keyPrefix +
            naturalKey({
              pokemon: card.name,
              setName: card.setName,
              cardNumber: card.cardNumber,
              finishId: finish.id,
              languageId: lang.id,
            })
          : `new|${keyText(finish.name)}|${keyText(card.name)}|${keyText(card.setName)}|${keyText(card.cardNumber)}`;
      incomingKeys.add(key);
      if (existing.has(key) || keys.has(key)) {
        duplicates++;
        continue;
      }
      keys.add(key);
      if (finish.id === null) newFinishes.add(finish.name);
      rows.push({
        tcId: card.id,
        finishName: finish.name,
        finishId: finish.id,
        owned: (card.ownedVariants ?? []).some((o) => keyText(o) === keyText(variant)),
      });
    }
  }
  return {
    tcSetId: set.setId,
    setName,
    logoUrl: set.logoUrl,
    cards,
    rows,
    skippedCards,
    duplicates,
    newFinishes: [...newFinishes],
    variantCount,
    intl: set.intl,
    languageId: lang.id,
    incomingKeys,
  };
}

/** A felvétel terve a beillesztett könyvjelző-szövegből (400 hibás szöveg, 409 már felvett set). */
export function planSetImport(db: Db, rawData: unknown): SetPlan {
  if (typeof rawData !== 'string' || !rawData.trim()) {
    throw new EditError(400, 'VALIDATION', 'Illeszd be a könyvjelző által kimásolt szöveget.', {
      data: 'Hiányzik a beillesztett szöveg.',
    });
  }
  let set: TcSet;
  try {
    set = parseSetPayload(rawData);
  } catch (err) {
    if (err instanceof TcParseError) {
      throw new EditError(400, 'VALIDATION', err.message, { data: err.message });
    }
    throw err;
  }
  if (db.prepare('SELECT 1 FROM ms_set WHERE tc_id = ?').get(set.setId)) {
    throw new EditError(409, 'EXISTS', `Ez a set már szerepel az MS-ben: ${set.setName}`);
  }
  const plan = buildSetPlan(db, set);
  if (!plan.intl) {
    throw new EditError(
      400,
      'VALIDATION',
      'Az MS csak angol (nemzetközi) lapokat vesz fel. A TCGcollectoron válaszd a nemzetközi (Intl) régiót, és kattints újra a könyvjelzőre.',
      { data: 'Nem nemzetközi régió.' },
    );
  }
  const clash = db.prepare('SELECT 1 FROM ms_set WHERE name = ? COLLATE NOCASE').get(plan.setName);
  if (clash) {
    throw new EditError(409, 'EXISTS', `Ez a set már szerepel az MS-ben: ${plan.setName}`);
  }
  if (!plan.rows.length) {
    throw new EditError(400, 'VALIDATION', 'A beillesztett listában nincs felvehető lap.', {
      data: 'Nincs felvehető lap.',
    });
  }
  return plan;
}

export function previewOfSet(plan: SetPlan): SetImportPreview {
  return {
    setId: plan.tcSetId,
    setName: plan.setName,
    cards: plan.cards.length,
    variants: plan.variantCount,
    rows: plan.rows.length,
    ownedRows: plan.rows.filter((r) => r.owned).length,
    newFinishes: plan.newFinishes,
    skippedCards: plan.skippedCards,
    intl: plan.intl,
    estimatedSeconds: plan.cards.length * SECONDS_PER_CARD,
  };
}

interface SyncContext {
  set: { id: number; tc_id: number; name: string; code: string | null };
  plan: SetPlan;
  gone: SetSyncGoneRow[];
}

/**
 * Egy már felvett set szinkronizálása a TCGcollectorról beillesztett adat alapján. Új sor: ami a
 * TCGcollectoron van, de az appban nincs (ez azonnal felvehető). Eltűnt sor: az appban van, a
 * TCGcollector forrásra mutat, de a beérkező adatban nincs (ezt csak külön megerősítéssel lehet
 * törölni). A meglévő sorokhoz (megjegyzés, megvan/úton állapot, kép) a szinkron nem nyúl.
 */
function syncContext(db: Db, rawId: unknown, rawData: unknown): SyncContext {
  const set =
    typeof rawId === 'number'
      ? (db.prepare('SELECT id, tc_id, name, code FROM ms_set WHERE id = ?').get(rawId) as
          SyncContext['set'] | undefined)
      : undefined;
  if (!set) throw new EditError(404, 'NOT_FOUND', 'Nincs ilyen set az MS-ben.');
  if (typeof rawData !== 'string' || !rawData.trim()) {
    throw new EditError(400, 'VALIDATION', 'Illeszd be a könyvjelző által kimásolt szöveget.', {
      data: 'Hiányzik a beillesztett szöveg.',
    });
  }
  let parsed: TcSet;
  try {
    parsed = parseSetPayload(rawData);
  } catch (err) {
    if (err instanceof TcParseError) {
      throw new EditError(400, 'VALIDATION', err.message, { data: err.message });
    }
    throw err;
  }
  if (parsed.setId !== set.tc_id) {
    throw new EditError(
      400,
      'VALIDATION',
      `A beillesztett adat másik setről szól (${parsed.setName}), nem a(z) ${set.name} setről. Nyisd meg a TCGcollectoron a(z) ${set.name} oldalát, és kattints újra a könyvjelzőre.`,
      { data: 'Másik set.' },
    );
  }
  const plan = buildSetPlan(db, parsed);
  if (!plan.intl) {
    throw new EditError(
      400,
      'VALIDATION',
      'Az MS csak angol (nemzetközi) lapokat vesz fel. A TCGcollectoron válaszd a nemzetközi (Intl) régiót, és kattints újra a könyvjelzőre.',
      { data: 'Nem nemzetközi régió.' },
    );
  }
  // Védelem a félig betöltött oldal ellen: lapok nélkül minden sor „eltűnt” lenne.
  if (!plan.cards.length) {
    throw new EditError(400, 'VALIDATION', 'A beillesztett listában nincs nemzetközi lap.', {
      data: 'Nincs lap.',
    });
  }
  plan.syncSet = { id: set.id, name: set.name, code: set.code };
  // Csak az új sorok lapjait kell letölteni.
  const needed = new Set(plan.rows.map((r) => r.tcId));
  plan.cards = plan.cards.filter((c) => needed.has(c.id));

  const gone = (
    db
      .prepare(
        `SELECT c.id, c.display_id AS displayId, c.pokemon AS name, c.card_number AS cardNumber,
                f.name AS finish, c.owned, c.on_the_way AS onTheWay, c.natural_key AS key
         FROM ms_card c JOIN finish f ON f.id = c.finish_id
         WHERE c.set_name = ? AND c.note LIKE '%tcgcollector.com/cards/%'
         ORDER BY c.display_id`,
      )
      .all(set.name) as (Omit<SetSyncGoneRow, 'owned' | 'onTheWay'> & {
      owned: number;
      onTheWay: number;
      key: string;
    })[]
  )
    .filter((r) => !plan.incomingKeys.has(r.key))
    .map(({ key: _key, ...r }) => ({ ...r, owned: r.owned === 1, onTheWay: r.onTheWay === 1 }));
  return { set, plan, gone };
}

/** A szinkron előnézete: új és eltűnt sorok, semmi nem változik. */
export function previewSetSync(db: Db, rawId: unknown, rawData: unknown): SetSyncPreview {
  const { set, plan, gone } = syncContext(db, rawId, rawData);
  return {
    setId: set.id,
    setName: set.name,
    cards: plan.cards.length,
    unchanged: plan.duplicates,
    newRows: plan.rows.length,
    newCards: plan.cards.length,
    newOwnedRows: plan.rows.filter((r) => r.owned).length,
    newFinishes: plan.newFinishes,
    skippedCards: plan.skippedCards,
    gone,
    estimatedSeconds: plan.cards.length * SECONDS_PER_CARD,
  };
}

/** Az új sorok felvételének terve (a háttérfolyamat indításához); 400, ha nincs új sor. */
export function planSetSync(db: Db, rawId: unknown, rawData: unknown): SetPlan {
  const { plan } = syncContext(db, rawId, rawData);
  if (!plan.rows.length) {
    throw new EditError(400, 'VALIDATION', 'Nincs új lap: a set naprakész.', {
      data: 'Nincs új lap.',
    });
  }
  return plan;
}

export interface RemoveGoneResult {
  set: string;
  deleted: number;
  backupFile: string;
}

/**
 * A TCGcollectoron már nem létező sorok törlése. Csak kifejezett megerősítéssel (`confirm: true`);
 * a törlendő sorokat a szerver a beillesztett adatból újra kiszámolja (nem a kliens listájából),
 * előtte mentés készül, és ha az nem sikerül, semmi nem törlődik.
 */
export async function removeGoneRows(
  db: Db,
  config: Config,
  rawId: unknown,
  rawData: unknown,
  confirm: unknown,
  backup: () => Promise<{ file: string }>,
): Promise<RemoveGoneResult> {
  if (confirm !== true) {
    throw new EditError(400, 'VALIDATION', 'A törléshez meg kell erősítened.', {
      confirm: 'Hiányzik a megerősítés.',
    });
  }
  const { set, gone } = syncContext(db, rawId, rawData);
  if (!gone.length) return { set: set.name, deleted: 0, backupFile: '' };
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
  const ids = gone.map((g) => g.id);
  const files = db.transaction(() => {
    const imageFiles: (string | null)[] = [];
    const pick = db.prepare('SELECT image_file FROM ms_card WHERE id = ?');
    const del = db.prepare('DELETE FROM ms_card WHERE id = ?');
    for (const id of ids) {
      imageFiles.push(
        (pick.get(id) as { image_file: string | null } | undefined)?.image_file ?? null,
      );
      del.run(id);
    }
    refreshDisplayIds(db, MS);
    return imageFiles;
  })();
  for (const f of files) removeImageFiles(config.imagesDir, f);
  return { set: set.name, deleted: ids.length, backupFile: file };
}

export interface SetJobOptions {
  db: Db;
  imagesDir: string;
  http: Http;
  log?: (msg: string, extra?: object) => void;
  now?: () => Date;
  /** A logó letöltésének újrapróbálkozási szünete (tesztben 0). */
  logoRetryDelayMs?: number;
}

const IDLE: SetImportStatus = {
  state: 'idle',
  setName: null,
  phase: null,
  done: 0,
  total: 0,
  created: 0,
  imagesOk: 0,
  imagesMissing: 0,
  setCodesMissing: 0,
  message: null,
  sync: false,
};

/**
 * Egy set felvétele háttérben (egyszerre egy). Lépések: 1. a lapok saját oldalai (szettkód,
 * nagy kép), 2. a sorok mentése egy tranzakcióban, 3. a képek letöltése. A 2. lépésig semmi
 * nem kerül az adatbázisba.
 */
export class SetImportJob {
  private status: SetImportStatus = { ...IDLE };
  private running: Promise<void> | null = null;
  private readonly now: () => Date;

  constructor(private readonly o: SetJobOptions) {
    this.now = o.now ?? (() => new Date());
  }

  get current(): SetImportStatus {
    return { ...this.status };
  }

  isRunning(): boolean {
    return this.running !== null;
  }

  async idle(): Promise<void> {
    while (this.running) await this.running;
  }

  start(plan: SetPlan): boolean {
    if (this.running) return false;
    this.status = {
      ...IDLE,
      state: 'running',
      setName: plan.syncSet?.name ?? plan.setName,
      phase: 'details',
      total: plan.cards.length,
      sync: plan.syncSet !== undefined,
    };
    this.running = this.run(plan)
      .catch((err: Error) => {
        this.o.log?.('set felvétel hiba', { set: plan.setName, error: err.message });
        this.status = { ...this.status, state: 'error', message: err.message };
      })
      .finally(() => {
        this.running = null;
      });
    return true;
  }

  private async run(plan: SetPlan): Promise<void> {
    const { db } = this.o;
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
      if (!page?.setCode) {
        this.status.setCodesMissing++;
        this.o.log?.('tcgcollector hiányzó szettkód', { id: card.id });
      }
      pages.set(card.id, page);
      this.status.done++;
    }
    // A set kódja minden lapján ugyanaz; ami egy lapnál hiányzik, azt a többitől kapja.
    const setCode =
      [...pages.values()].find((p) => p?.setCode)?.setCode ?? plan.syncSet?.code ?? null;
    // Csak akkor figyelmeztetünk, ha a setnek egyetlen lapjáról sem olvasható ki a kód: egy-egy
    // lap hiányzó kódját a set többi lapja pótolja, ez nem hiba.
    if (setCode) this.status.setCodesMissing = 0;
    const sync = plan.syncSet;

    this.status = { ...this.status, phase: 'saving', done: 0, total: plan.rows.length };
    const ts = this.now().toISOString();
    const rowIds = new Map<number, number[]>();
    db.transaction(() => {
      if (sync) {
        // Szinkron: a setnek már léteznie kell (közben nem törölték).
        if (!db.prepare('SELECT 1 FROM ms_set WHERE id = ?').get(sync.id)) {
          throw new Error(`A set közben törlődött az MS-ből: ${sync.name}`);
        }
      } else if (
        db
          .prepare('SELECT 1 FROM ms_set WHERE tc_id = ? OR name = ? COLLATE NOCASE')
          .get(plan.tcSetId, plan.setName)
      ) {
        throw new Error(`Ez a set már szerepel az MS-ben: ${plan.setName}`);
      }
      // A promó set neve elé kerül az éra neve („Promo” → „Scarlet & Violet Promo”).
      const storedName = (n: string) => msSetDisplayName(n, setCode);
      if (!sync) {
        db.prepare('INSERT INTO ms_set (tc_id, name, code, imported_at) VALUES (?, ?, ?, ?)').run(
          plan.tcSetId,
          storedName(plan.setName),
          setCode,
          ts,
        );
      }
      const finishIds = new Map<string, number>();
      const addFinish = db.prepare(
        `INSERT INTO finish (name, description, sort_order)
         VALUES (?, 'TCGcollector variáns', (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM finish))`,
      );
      const findFinish = db.prepare('SELECT id FROM finish WHERE name = ?');
      const insert = db.prepare(
        `INSERT OR IGNORE INTO ms_card (owned, pokemon, set_name, set_code, card_number, finish_id,
                                        language_id, note, display_id, image_status, created_at,
                                        updated_at, natural_key)
         VALUES (@owned, @name, @setName, @setCode, @cardNumber, @finishId, @languageId, @note, '',
                 'pending', @ts, @ts, @key)`,
      );
      const byId = new Map(plan.cards.map((c) => [c.id, c]));
      for (const row of plan.rows) {
        const card = byId.get(row.tcId)!;
        let finishId = row.finishId ?? finishIds.get(row.finishName);
        if (finishId === undefined) {
          const found = findFinish.get(row.finishName) as { id: number } | undefined;
          finishId = found?.id ?? Number(addFinish.run(row.finishName).lastInsertRowid);
          finishIds.set(row.finishName, finishId);
        }
        const fields = {
          pokemon: card.name,
          setName: card.setName,
          cardNumber: card.cardNumber,
          finishId,
          languageId: plan.languageId,
        };
        const res = insert.run({
          name: card.name,
          setName: storedName(card.setName),
          setCode: pages.get(card.id)?.setCode ?? setCode,
          cardNumber: card.cardNumber,
          finishId,
          languageId: plan.languageId,
          owned: row.owned ? 1 : 0,
          note: `Forrás: ${cardPageUrl(card.id)}`,
          ts,
          key: MS.keyPrefix + naturalKey(fields),
        });
        if (res.changes === 0) continue;
        const list = rowIds.get(card.id) ?? [];
        list.push(Number(res.lastInsertRowid));
        rowIds.set(card.id, list);
        this.status.created++;
        this.status.done++;
      }
      refreshDisplayIds(db, MS);
    })();

    this.status = { ...this.status, phase: 'images', done: 0, total: plan.cards.length };
    const setImage = db.prepare(
      `UPDATE ms_card SET image_status = 'exact', image_file = @file, image_source = @source,
              image_checked_at = @ts
       WHERE id = @id AND image_status = 'pending'`,
    );
    for (const card of plan.cards) {
      const ids = rowIds.get(card.id) ?? [];
      const url = pages.get(card.id)?.image ?? card.image;
      let bytes: Buffer | null = null;
      if (ids.length && url) {
        try {
          bytes = await this.o.http.bytes(url);
        } catch (err) {
          this.o.log?.('tcgcollector kép hiba', { id: card.id, error: (err as Error).message });
        }
      }
      for (const id of ids) {
        const file = bytes ? await storeImage(this.o.imagesDir, id, bytes, MS.imagePrefix) : null;
        if (!file) {
          this.status.imagesMissing++;
          continue;
        }
        setImage.run({
          id,
          file,
          source: cardPageUrl(card.id),
          ts: this.now().toISOString(),
        });
        this.status.imagesOk++;
      }
      this.status.done++;
    }
    // A logó hiánya nem hiba: a set felvétele ettől még sikeres, a logó később pótolható.
    // A logó URL-jét a könyvjelző a böngészőből küldi (a Cloudflare ott nem blokkol); ha nincs
    // vagy nem jön le, a set-oldalról próbáljuk meg újrapróbálkozással.
    if (sync) {
      // Szinkronnál csak akkor pótoljuk a logót, ha a setnek még nincs.
      const has = db.prepare('SELECT logo_file FROM ms_set WHERE id = ?').get(sync.id) as
        { logo_file: string | null } | undefined;
      if (has && !has.logo_file) {
        await refreshSetLogo(db, this.o.imagesDir, this.o.http, plan.tcSetId, this.o.log, 0).catch(
          () => false,
        );
      }
      this.status = { ...this.status, state: 'done', phase: null };
      return;
    }
    const direct = plan.logoUrl
      ? await storeLogoFromUrl(db, this.o.imagesDir, this.o.http, plan.tcSetId, plan.logoUrl)
      : false;
    if (!direct) {
      await refreshSetLogo(
        db,
        this.o.imagesDir,
        this.o.http,
        plan.tcSetId,
        this.o.log,
        this.o.logoRetryDelayMs,
      ).catch(() => false);
    }
    this.status = { ...this.status, state: 'done', phase: null };
  }
}

/** A logó letöltése egy már ismert képtár-URL-ről; igaz, ha eltárolódott. */
async function storeLogoFromUrl(
  db: Db,
  imagesDir: string,
  http: Http,
  tcSetId: number,
  url: string,
): Promise<boolean> {
  try {
    const bytes = await http.bytes(url);
    const file = bytes ? await storeSetLogo(imagesDir, tcSetId, bytes) : null;
    if (!file) return false;
    db.prepare('UPDATE ms_set SET logo_file = ? WHERE tc_id = ?').run(file, tcSetId);
    return true;
  } catch {
    return false;
  }
}

/**
 * A set logójának letöltése a TCGcollector set-oldaláról (`og:image`). Igaz, ha új logó került
 * a setre. Hálózati vagy képhiba esetén a meglévő logó marad, és hamis a válasz.
 */
export async function refreshSetLogo(
  db: Db,
  imagesDir: string,
  http: Http,
  tcSetId: number,
  log?: (msg: string, extra?: object) => void,
  retryDelayMs = LOGO_RETRY_DELAY_MS,
): Promise<boolean> {
  const row = db.prepare('SELECT logo_file FROM ms_set WHERE tc_id = ?').get(tcSetId) as
    { logo_file: string | null } | undefined;
  if (!row) return false;
  // A TCGcollector néha köztes oldalt ad az og:image nélkül: kis szünettel újrapróbáljuk.
  for (let attempt = 1; attempt <= LOGO_ATTEMPTS; attempt++) {
    try {
      const html = await http.text(setPageUrl(tcSetId), 8 * 1024 * 1024);
      const url = html ? parseSetLogo(html) : null;
      const bytes = url ? await http.bytes(url) : null;
      const file = bytes ? await storeSetLogo(imagesDir, tcSetId, bytes) : null;
      if (file) {
        db.prepare('UPDATE ms_set SET logo_file = ? WHERE tc_id = ?').run(file, tcSetId);
        if (row.logo_file && row.logo_file !== file) removeImageFiles(imagesDir, row.logo_file);
        return true;
      }
    } catch (err) {
      log?.('set logó hiba', { tcSetId, attempt, error: (err as Error).message });
    }
    if (attempt < LOGO_ATTEMPTS && retryDelayMs > 0) {
      await new Promise((r) => setTimeout(r, retryDelayMs));
    }
  }
  return false;
}

const LOGO_ATTEMPTS = 4;
const LOGO_RETRY_DELAY_MS = 4000;

/** A logó nélküli setek logójának pótlása (egy kérés / set, a http kis tempóban küld). */
export async function fillMissingSetLogos(
  db: Db,
  imagesDir: string,
  http: Http,
  log?: (msg: string, extra?: object) => void,
  retryDelayMs?: number,
): Promise<{ updated: string[]; missing: string[] }> {
  const sets = db
    .prepare('SELECT tc_id, name FROM ms_set WHERE logo_file IS NULL ORDER BY id')
    .all() as { tc_id: number; name: string }[];
  const updated: string[] = [];
  const missing: string[] = [];
  for (const s of sets) {
    const ok = await refreshSetLogo(db, imagesDir, http, s.tc_id, log, retryDelayMs);
    (ok ? updated : missing).push(s.name);
  }
  return { updated, missing };
}

/**
 * Kép újrakeresése MS lapnál: a TCGcollector lap oldaláról (a megjegyzésben vagy a
 * képforrásban lévő link) újra letölti a képet. `null`, ha nincs forrás vagy nem jött kép.
 */
export async function refreshMsImage(
  db: Db,
  imagesDir: string,
  http: Http,
  id: number,
  now = new Date(),
): Promise<boolean> {
  const row = db
    .prepare('SELECT note, image_source, image_file FROM ms_card WHERE id = ?')
    .get(id) as
    { note: string; image_source: string | null; image_file: string | null } | undefined;
  if (!row) return false;
  const link = /https:\/\/www\.tcgcollector\.com\/cards\/\d+/u.exec(
    `${row.image_source ?? ''} ${row.note}`,
  )?.[0];
  let file: string | null = null;
  if (link) {
    try {
      const html = await http.text(link, 8 * 1024 * 1024);
      const image = html ? parseCardPage(html).image : null;
      const bytes = image ? await http.bytes(image) : null;
      file = bytes ? await storeImage(imagesDir, id, bytes, MS.imagePrefix) : null;
    } catch {
      file = null;
    }
  }
  db.prepare(
    `UPDATE ms_card SET image_status = @status, image_file = COALESCE(@file, image_file),
            image_source = COALESCE(@source, image_source), image_checked_at = @ts WHERE id = @id`,
  ).run({
    id,
    status: file ? 'exact' : row.image_file ? 'exact' : 'none',
    file,
    source: file ? link : null,
    ts: now.toISOString(),
  });
  if (file && row.image_file && row.image_file !== file)
    removeImageFiles(imagesDir, row.image_file);
  return true;
}

export interface DeleteSetResult {
  set: string;
  deleted: number;
  backupFile: string;
}

/**
 * Egy set összes lapjának törlése. Előtte mentés; ha az nem sikerül, semmit nem töröl.
 */
export async function deleteSet(
  db: Db,
  config: Config,
  rawId: unknown,
  confirm: unknown,
  backup: () => Promise<{ file: string }>,
): Promise<DeleteSetResult> {
  if (confirm !== DELETE_CONFIRM_TEXT) {
    throw new EditError(400, 'VALIDATION', `A törléshez írd be pontosan: ${DELETE_CONFIRM_TEXT}`, {
      confirm: 'Nem egyezik.',
    });
  }
  const set =
    typeof rawId === 'number'
      ? (db.prepare('SELECT id, name FROM ms_set WHERE id = ?').get(rawId) as
          { id: number; name: string } | undefined)
      : undefined;
  if (!set) throw new EditError(404, 'NOT_FOUND', 'Nincs ilyen set az MS-ben.');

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
  const result = db.transaction(() => {
    const files = (
      db.prepare('SELECT image_file FROM ms_card WHERE set_name = ?').all(set.name) as {
        image_file: string | null;
      }[]
    ).map((r) => r.image_file);
    files.push(
      (
        db.prepare('SELECT logo_file FROM ms_set WHERE id = ?').get(set.id) as {
          logo_file: string | null;
        }
      ).logo_file,
    );
    const deleted = db.prepare('DELETE FROM ms_card WHERE set_name = ?').run(set.name).changes;
    db.prepare('DELETE FROM ms_set WHERE id = ?').run(set.id);
    refreshDisplayIds(db, MS);
    return { files, deleted };
  })();
  for (const f of result.files) removeImageFiles(config.imagesDir, f);
  return { set: set.name, deleted: result.deleted, backupFile: file };
}

export { setPageUrl };

/**
 * Az MS promó setjeinek névjavítása: az általános „Promo” név elé kerül az éra neve. A kód a
 * set kódjából (`ms_set.code`) jön; ismételten futtatva nem változtat semmit. Visszaadja az
 * átnevezett setek számát.
 */
export function renameMsPromoSets(db: Db): number {
  const sets = db.prepare('SELECT id, name, code FROM ms_set').all() as {
    id: number;
    name: string;
    code: string | null;
  }[];
  let n = 0;
  db.transaction(() => {
    // Régi import: a „… Promos No. 500” című lap setneve „… Promos No.” lett; vissza a set nevére.
    for (const s of sets) {
      n += db
        .prepare('UPDATE ms_card SET set_name = ? WHERE set_name = ?')
        .run(s.name, `${s.name} No.`).changes;
    }
    for (const s of sets) {
      const next = msSetDisplayName(s.name, s.code);
      if (next === s.name) continue;
      if (db.prepare('SELECT 1 FROM ms_set WHERE name = ? COLLATE NOCASE').get(next)) continue;
      db.prepare('UPDATE ms_set SET name = ? WHERE id = ?').run(next, s.id);
      db.prepare('UPDATE ms_card SET set_name = ? WHERE set_name = ?').run(next, s.name);
      n++;
    }
  })();
  return n;
}
