import fs from 'node:fs';
import path from 'node:path';
import Fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyServerOptions,
} from 'fastify';
import fastifyStatic from '@fastify/static';
import type { ApiErrorBody, Health, ImageStatusCounts } from '@gms/shared';
import type { Config } from './config.js';
import { GMS, MS, type Collection } from './collection.js';
import type { Db } from './db/open.js';
import { z } from 'zod';
import {
  OnTheWayError,
  getCard,
  getImportSummary,
  getLookups,
  getStats,
  listCards,
  setOnTheWay,
  setOwned,
} from './cards.js';
import {
  createCard,
  createFinish,
  createLanguage,
  deleteCard,
  EditError,
  updateCard,
  updateFinish,
} from './editing.js';
import { IMAGE_FILE_RE, type ImageCollector } from './images/index.js';
import { imageDiagnostics } from './images/diagnostics.js';
import { createHttp, type Http } from './images/http.js';
import {
  MANUAL_UPLOAD_SOURCE,
  MAX_MANUAL_BYTES,
  ManualImageError,
  parseImageUrl,
  setManualImage,
} from './images/manual.js';
import { WEB_DIST_DIR } from './paths.js';
import { backupStatus, isBackupRunning, runBackupExclusive } from './backup.js';
import { exportFileName, safeNamePart, toCsv, toXlsx, type ExportFormat } from './export.js';
import type { Card, PokedexName } from '@gms/shared';
import { pokedex } from './pokedex.js';
import {
  DELETE_CONFIRM_TEXT,
  deletePokemon,
  listPokemon,
  planPokemonImport,
  previewOf,
} from './pokemon.js';
import { PokemonImportJob } from './tcgcollector/job.js';
import {
  DELETE_CONFIRM_TEXT as MS_DELETE_CONFIRM_TEXT,
  SetImportJob,
  deleteSet,
  listSets,
  planSetImport,
  planSetSync,
  previewSetSync,
  removeGoneRows,
  previewOfSet,
  refreshMsImage,
  fillMissingSetLogos,
  renameMsPromoSets,
} from './masterset.js';
import {
  bookmarkletHref,
  pokedexPageUrl,
  setBookmarkletHref,
  setPageUrl,
} from './tcgcollector/parse.js';

export interface AppOptions {
  db: Db;
  config: Config;
  version: string;
  /** A React build mappája; ha nem létezik, csak az API fut. */
  webDistDir?: string | null;
  /** `true`: naplózás a standard kimenetre; objektum: pl. `{ stream }` a naplófájlhoz. */
  logger?: FastifyServerOptions['logger'];
  /** A képgyűjtő háttérsor; nélküle a kártyák `pending` állapotban várnak. */
  collector?: ImageCollector | null;
  /** HTTP-kliens a kézi képlinkek letöltéséhez (tesztben cserélhető). */
  imageHttp?: Http;
  /** HTTP-kliens a TCGcollector lapoldalaihoz és képeihez (tesztben cserélhető). */
  tcgcollectorHttp?: Http;
  /** A Pokémon törlése előtti mentés (tesztben cserélhető). */
  backupBeforeDelete?: () => Promise<{ file: string }>;
  /** A set-logó letöltésének újrapróbálkozási szünete ezredmásodpercben (tesztben 0). */
  logoRetryDelayMs?: number;
}

export function sendError(
  reply: FastifyReply,
  status: number,
  code: string,
  message: string,
  details?: unknown,
): FastifyReply {
  const body: ApiErrorBody = {
    error: { code, message, ...(details === undefined ? {} : { details }) },
  };
  return reply.code(status).send(body);
}

const ownedBodySchema = z.object({ owned: z.boolean() }).strict();
const onTheWayBodySchema = z.object({ onTheWay: z.boolean() }).strict();

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function allowedHosts(port: number): Set<string> {
  return new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
}

/**
 * Host fejléc ellenőrzése. A loopback címek mindig engedettek; a GMS_ALLOWED_HOSTS elemei
 * "név:port" (pontos egyezés) vagy "név" (bármely porttal). `extra === null`: bármi mehet.
 */
export function isHostAllowed(host: string, port: number, extra: string[] | null): boolean {
  if (allowedHosts(port).has(host)) return true;
  if (extra === null) return true;
  const name = host.replace(/:\d+$/u, '');
  return extra.some((e) => e === host || (!/:\d+$/u.test(e) && e === name));
}

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const { db, config } = opts;
  // Egyszeri adatjavítás: a promó setek neve elé kerül az éra neve (idempotens).
  renameMsPromoSets(db);
  const app = Fastify({ logger: opts.logger ?? false });
  const isOriginAllowed = (origin: string): boolean => {
    const m = /^https?:\/\/([^/]+)$/u.exec(origin.toLowerCase());
    return m !== null && isHostAllowed(m[1]!, config.port, config.allowedHosts);
  };

  // DNS-rebinding és idegen oldalak elleni védelem (technikai spec 6., S-61).
  app.addHook('onRequest', async (req, reply) => {
    const host = (req.headers.host ?? '').toLowerCase();
    if (!host || !isHostAllowed(host, config.port, config.allowedHosts)) {
      return sendError(reply, 403, 'FORBIDDEN_HOST', 'A kérés nem engedélyezett címről érkezett.');
    }
    const origin = req.headers.origin;
    if (!SAFE_METHODS.has(req.method) && origin !== undefined && !isOriginAllowed(origin)) {
      return sendError(
        reply,
        403,
        'FORBIDDEN_ORIGIN',
        'A kérés nem engedélyezett oldalról érkezett.',
      );
    }
  });

  app.get('/api/health', async (): Promise<Health> => {
    db.prepare('SELECT 1').get();
    return { ok: true, version: opts.version, dbPath: config.dbPath, appTitle: config.appTitle };
  });

  /** Pozitív egész azonosító az útvonalból; ha nem az, `null` (→ 404). */
  const idParam = (raw: string): number | null => {
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
  };
  const cardNotFound = (reply: FastifyReply) =>
    sendError(reply, 404, 'NOT_FOUND', 'A kártya nem található.');

  // Kézi kép: a törzs maga a képfájl (image/*), vagy JSON { url } képlink.
  app.addContentTypeParser(
    /^image\/[\w.+-]+$/u,
    { parseAs: 'buffer', bodyLimit: MAX_MANUAL_BYTES },
    (_req, body, done) => done(null, body),
  );
  let imageHttp = opts.imageHttp;
  const registerCardRoutes = (
    base: string,
    col: Collection,
    kick: () => void,
    refreshImage: (id: number) => boolean | Promise<boolean>,
  ) => {
    app.get(`${base}/cards`, async () => listCards(db, col));

    app.get(`${base}/stats`, async () => getStats(db, col));

    app.get<{ Params: { id: string } }>(`${base}/cards/:id`, async (req, reply) => {
      const id = Number(req.params.id);
      const card = Number.isInteger(id) && id > 0 ? getCard(db, id, col) : null;
      if (!card) return sendError(reply, 404, 'NOT_FOUND', 'A kártya nem található.');
      return card;
    });

    app.put<{ Params: { id: string } }>(`${base}/cards/:id/owned`, async (req, reply) => {
      const id = Number(req.params.id);
      const body = ownedBodySchema.safeParse(req.body);
      if (!body.success) {
        return sendError(
          reply,
          400,
          'VALIDATION',
          'Hibás kérés: az "owned" mező igaz/hamis legyen.',
        );
      }
      const card =
        Number.isInteger(id) && id > 0 ? setOwned(db, id, body.data.owned, new Date(), col) : null;
      if (!card) return sendError(reply, 404, 'NOT_FOUND', 'A kártya nem található.');
      return card;
    });

    app.put<{ Params: { id: string } }>(`${base}/cards/:id/on-the-way`, async (req, reply) => {
      const id = Number(req.params.id);
      const body = onTheWayBodySchema.safeParse(req.body);
      if (!body.success) {
        return sendError(
          reply,
          400,
          'VALIDATION',
          'Hibás kérés: az "onTheWay" mező igaz/hamis legyen.',
        );
      }
      try {
        const card =
          Number.isInteger(id) && id > 0
            ? setOnTheWay(db, id, body.data.onTheWay, new Date(), col)
            : null;
        if (!card) return sendError(reply, 404, 'NOT_FOUND', 'A kártya nem található.');
        return card;
      } catch (err) {
        if (err instanceof OnTheWayError) return sendError(reply, 400, 'VALIDATION', err.message);
        throw err;
      }
    });

    app.post(`${base}/cards`, async (req, reply) => {
      const card = createCard(db, req.body ?? {}, new Date(), col);
      kick();
      return reply.code(201).send(card);
    });

    app.patch<{ Params: { id: string } }>(`${base}/cards/:id`, async (req, reply) => {
      const id = idParam(req.params.id);
      if (id === null) return cardNotFound(reply);
      const card = updateCard(db, config.imagesDir, id, req.body ?? {}, new Date(), col);
      if (card.image.status === 'pending') kick();
      return card;
    });

    app.delete<{ Params: { id: string } }>(`${base}/cards/:id`, async (req, reply) => {
      const id = idParam(req.params.id);
      if (id === null) return cardNotFound(reply);
      deleteCard(db, config.imagesDir, id, col);
      return reply.code(204).send();
    });

    app.post<{ Params: { id: string } }>(`${base}/cards/:id/image/refresh`, async (req, reply) => {
      const id = idParam(req.params.id);
      if (id === null) return cardNotFound(reply);
      if (!(await refreshImage(id))) return cardNotFound(reply);
      const card = getCard(db, id, col);
      return card ?? cardNotFound(reply);
    });

    app.put<{ Params: { id: string } }>(`${base}/cards/:id/image`, async (req, reply) => {
      const id = idParam(req.params.id);
      if (id === null) return cardNotFound(reply);
      try {
        let bytes: Buffer | null;
        let source = MANUAL_UPLOAD_SOURCE;
        if (Buffer.isBuffer(req.body)) {
          bytes = req.body;
        } else {
          source = parseImageUrl((req.body as { url?: unknown } | null)?.url);
          imageHttp ??= createHttp({ delayMs: 0 });
          try {
            bytes = await imageHttp.bytes(source);
          } catch {
            bytes = null;
          }
          if (!bytes) {
            throw new ManualImageError(400, 'DOWNLOAD', 'A kép nem tölthető le erről a linkről.');
          }
        }
        if (!(await setManualImage(db, config.imagesDir, id, bytes, source, new Date(), col))) {
          return cardNotFound(reply);
        }
      } catch (err) {
        if (err instanceof ManualImageError) {
          return sendError(reply, err.status, err.code, err.message);
        }
        throw err;
      }
      return getCard(db, id, col) ?? cardNotFound(reply);
    });
  };

  registerCardRoutes(
    '/api',
    GMS,
    () => opts.collector?.kick(),
    (id) => {
      if (opts.collector) return opts.collector.requestRefresh(id);
      db.prepare(`UPDATE card SET image_status = 'pending' WHERE id = ?`).run(id);
      return true;
    },
  );

  const imageCounts = (table: Collection['table']): ImageStatusCounts => {
    const out: ImageStatusCounts = {
      total: 0,
      pending: 0,
      exact: 0,
      fallback: 0,
      none: 0,
      error: 0,
    };
    const rows = db
      .prepare(`SELECT image_status AS s, COUNT(*) AS n FROM ${table} GROUP BY image_status`)
      .all() as { s: Exclude<keyof ImageStatusCounts, 'total'>; n: number }[];
    for (const r of rows) {
      out[r.s] = r.n;
      out.total += r.n;
    }
    return out;
  };
  app.get('/api/images/status', async () => imageCounts('card'));
  app.get('/api/images/diagnostics', async () => imageDiagnostics(config.imagesDir));
  app.get('/api/ms/images/status', async () => imageCounts('ms_card'));

  app.get<{ Params: { file: string } }>('/api/images/:file', async (req, reply) => {
    const file = req.params.file;
    if (!IMAGE_FILE_RE.test(file)) {
      return sendError(reply, 400, 'BAD_FILE', 'Érvénytelen képfájlnév.');
    }
    const full = path.join(config.imagesDir, file);
    if (!fs.existsSync(full)) return sendError(reply, 404, 'NOT_FOUND', 'A kép nem található.');
    return reply
      .header('cache-control', 'public, max-age=31536000, immutable')
      .type('image/webp')
      .send(fs.createReadStream(full));
  });

  app.get('/api/lookups', async () => getLookups(db));
  app.get('/api/ms/lookups', async () => getLookups(db, MS));

  app.post('/api/finishes', async (req, reply) =>
    reply.code(201).send(createFinish(db, req.body ?? {})),
  );

  app.patch<{ Params: { id: string } }>('/api/finishes/:id', async (req, reply) => {
    const id = idParam(req.params.id);
    if (id === null) return sendError(reply, 404, 'NOT_FOUND', 'A nyomási változat nem található.');
    return updateFinish(db, id, req.body ?? {});
  });

  app.post('/api/languages', async (req, reply) =>
    reply.code(201).send(createLanguage(db, req.body ?? {})),
  );

  // Export (S-50, S-51): ids nélkül a teljes gyűjtemény; ids esetén a megadott sorrendben.
  const exportCards = async (
    col: Collection,
    reply: FastifyReply,
    format: string | undefined,
    rawIds: string[] | undefined,
    name: string | undefined,
  ) => {
    if (format !== 'xlsx' && format !== 'csv') {
      return sendError(reply, 400, 'VALIDATION', 'A formátum xlsx vagy csv lehet.');
    }
    const all = listCards(db, col);
    let cards: Card[] = all;
    if (rawIds !== undefined) {
      const byId = new Map(all.map((c) => [c.id, c]));
      const ids = rawIds
        .flatMap((v) => String(v).split(','))
        .filter(Boolean)
        .map(Number);
      if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
        return sendError(reply, 400, 'VALIDATION', 'Hibás kártyaazonosító a listában.');
      }
      cards = ids.map((id) => byId.get(id)).filter((c): c is Card => c !== undefined);
    }
    const fmt = format as ExportFormat;
    const fileName = exportFileName(
      fmt,
      cards === all ? null : safeNamePart(name),
      new Date(),
      col.id === 'ms' ? 'MS' : 'GMS',
    );
    const body = fmt === 'xlsx' ? await toXlsx(cards) : toCsv(cards);
    const type =
      fmt === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'text/csv; charset=utf-8';
    return reply
      .header('content-type', type)
      .header('content-disposition', `attachment; filename="${fileName}"`)
      .send(body);
  };

  const registerExport = (base: string, col: Collection) => {
    app.get<{ Querystring: { format?: string; ids?: string; name?: string } }>(
      `${base}/export`,
      async (req, reply) =>
        exportCards(
          col,
          reply,
          req.query.format,
          req.query.ids === undefined ? undefined : [req.query.ids],
          req.query.name,
        ),
    );

    app.post<{ Body: { format?: string; ids?: number[]; name?: string } }>(
      `${base}/export`,
      async (req, reply) => {
        const b = req.body ?? {};
        const ids = Array.isArray(b.ids) ? b.ids.map(String) : undefined;
        return exportCards(
          col,
          reply,
          b.format,
          ids,
          typeof b.name === 'string' ? b.name : undefined,
        );
      },
    );
  };
  registerExport('/api', GMS);
  registerExport('/api/ms', MS);

  app.get('/api/backup/status', async () =>
    backupStatus(db, config, new Date(), isBackupRunning()),
  );

  app.post('/api/backup/run', async (_req, reply) => {
    if (isBackupRunning()) return sendError(reply, 409, 'BUSY', 'Már fut egy mentés.');
    try {
      const result = await runBackupExclusive(db, config);
      return { ok: true, ...result, status: backupStatus(db, config) };
    } catch (err) {
      return sendError(
        reply,
        500,
        'BACKUP_FAILED',
        `A mentés nem sikerült: ${(err as Error).message}`,
      );
    }
  });

  // Új Pokémon felvétele a TCGcollectorból, és egy Pokémon törlése.
  app.get('/api/pokedex', async (): Promise<PokedexName[]> =>
    pokedex().map((p) => ({ dex: p.dex, name: p.en })),
  );

  app.get('/api/pokemon', async () => listPokemon(db));

  app.get('/api/tcgcollector/bookmarklet', async () => ({
    href: bookmarkletHref(),
    pokedexUrl: pokedexPageUrl(0).replace(/0$/u, ''),
  }));

  const importJob = new PokemonImportJob({
    db,
    imagesDir: config.imagesDir,
    http: opts.tcgcollectorHttp ?? createHttp({ delayMs: 1000 }),
    collector: opts.collector,
    log: (msg, extra) => app.log.info(extra ?? {}, msg),
  });
  app.addHook('onClose', async () => importJob.idle());
  const BIG_BODY = { bodyLimit: 16 * 1024 * 1024 };
  type ImportBody = { Body: { pokemon?: unknown; data?: unknown } | null };

  app.post<ImportBody>('/api/pokemon/preview', BIG_BODY, async (req) =>
    previewOf(planPokemonImport(db, req.body?.pokemon, req.body?.data)),
  );

  app.post<ImportBody>('/api/pokemon/import', BIG_BODY, async (req, reply) => {
    if (importJob.isRunning()) {
      return sendError(reply, 409, 'BUSY', 'Már folyamatban van egy Pokémon felvétele.');
    }
    const plan = planPokemonImport(db, req.body?.pokemon, req.body?.data);
    importJob.start(plan);
    return reply.code(202).send(importJob.current);
  });

  app.get('/api/pokemon/import/status', async () => importJob.current);

  app.post<{ Body: { pokemon?: unknown; confirm?: unknown } | null }>(
    '/api/pokemon/delete',
    async (req, reply) => {
      const name = req.body?.pokemon;
      if (importJob.isRunning() && importJob.current.pokemon === name) {
        return sendError(reply, 409, 'BUSY', 'Ennek a Pokémonnak a felvétele még folyamatban van.');
      }
      if (req.body?.confirm === DELETE_CONFIRM_TEXT && isBackupRunning()) {
        return sendError(reply, 409, 'BUSY', 'Éppen fut egy mentés, próbáld újra pár perc múlva.');
      }
      const backup = opts.backupBeforeDelete ?? (() => runBackupExclusive(db, config));
      return deletePokemon(db, config, name, req.body?.confirm, backup);
    },
  );

  // MS (Masterset): angol set-masterset-ek, a GMS-től külön gyűjteményben.
  const msHttp = opts.tcgcollectorHttp ?? createHttp({ delayMs: 1000 });
  registerCardRoutes(
    '/api/ms',
    MS,
    () => undefined,
    (id) => refreshMsImage(db, config.imagesDir, msHttp, id),
  );
  app.get('/api/ms/sets', async () => listSets(db));
  app.get('/api/ms/bookmarklet', async () => ({
    href: setBookmarkletHref(),
    setsUrl: `${setPageUrl(0).replace(/0$/u, '').replace(/\/$/u, '')}/intl`,
  }));
  const setJob = new SetImportJob({
    db,
    imagesDir: config.imagesDir,
    http: msHttp,
    log: (msg, extra) => app.log.info(extra ?? {}, msg),
    logoRetryDelayMs: opts.logoRetryDelayMs,
  });
  app.addHook('onClose', async () => setJob.idle());
  type SetImportBody = { Body: { data?: unknown } | null };

  app.post<SetImportBody>('/api/ms/sets/preview', BIG_BODY, async (req) =>
    previewOfSet(planSetImport(db, req.body?.data)),
  );

  app.post<SetImportBody>('/api/ms/sets/import', BIG_BODY, async (req, reply) => {
    if (setJob.isRunning()) {
      return sendError(reply, 409, 'BUSY', 'Már folyamatban van egy set felvétele.');
    }
    const plan = planSetImport(db, req.body?.data);
    setJob.start(plan);
    return reply.code(202).send(setJob.current);
  });

  // Szinkron: egy már felvett set összevetése a TCGcollectorról beillesztett adattal.
  type SyncBody = { Params: { id: string }; Body: { data?: unknown; confirm?: unknown } | null };
  const syncId = (id: string) => (/^\d+$/u.test(id) ? Number(id) : NaN);

  app.post<SyncBody>('/api/ms/sets/:id/sync/preview', BIG_BODY, async (req) =>
    previewSetSync(db, syncId(req.params.id), req.body?.data),
  );

  app.post<SyncBody>('/api/ms/sets/:id/sync', BIG_BODY, async (req, reply) => {
    if (setJob.isRunning()) {
      return sendError(reply, 409, 'BUSY', 'Már folyamatban van egy set felvétele.');
    }
    const plan = planSetSync(db, syncId(req.params.id), req.body?.data);
    setJob.start(plan);
    return reply.code(202).send(setJob.current);
  });

  app.post<SyncBody>('/api/ms/sets/:id/sync/remove', BIG_BODY, async (req, reply) => {
    if (setJob.isRunning()) {
      return sendError(reply, 409, 'BUSY', 'Egy set felvétele még folyamatban van.');
    }
    if (req.body?.confirm === true && isBackupRunning()) {
      return sendError(reply, 409, 'BUSY', 'Éppen fut egy mentés, próbáld újra pár perc múlva.');
    }
    const backup = opts.backupBeforeDelete ?? (() => runBackupExclusive(db, config));
    return removeGoneRows(
      db,
      config,
      syncId(req.params.id),
      req.body?.data,
      req.body?.confirm,
      backup,
    );
  });

  app.get('/api/ms/sets/import/status', async () => setJob.current);

  // A logó nélküli setek logójának pótlása (a set-oldal og:image képe, egy kérés / set).
  app.post('/api/ms/sets/logos', async (_req, reply) => {
    if (setJob.isRunning()) {
      return sendError(reply, 409, 'BUSY', 'Egy set felvétele még folyamatban van.');
    }
    return fillMissingSetLogos(
      db,
      config.imagesDir,
      msHttp,
      (m, x) => app.log.warn(x, m),
      opts.logoRetryDelayMs,
    );
  });

  app.post<{ Body: { id?: unknown; confirm?: unknown } | null }>(
    '/api/ms/sets/delete',
    async (req, reply) => {
      if (setJob.isRunning()) {
        return sendError(reply, 409, 'BUSY', 'Egy set felvétele még folyamatban van.');
      }
      if (req.body?.confirm === MS_DELETE_CONFIRM_TEXT && isBackupRunning()) {
        return sendError(reply, 409, 'BUSY', 'Éppen fut egy mentés, próbáld újra pár perc múlva.');
      }
      const backup = opts.backupBeforeDelete ?? (() => runBackupExclusive(db, config));
      return deleteSet(db, config, req.body?.id, req.body?.confirm, backup);
    },
  );

  app.get('/api/import/summary', async (_req, reply) => {
    const summary = getImportSummary(db);
    if (!summary) return sendError(reply, 404, 'NOT_IMPORTED', 'Még nem volt import.');
    return summary;
  });

  // Az API-hibák egységes alakja; a statikus fájlok regisztrálása előtt kell beállítani,
  // különben a Fastify alapértelmezett (más alakú) hibaválasza érvényes.
  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof EditError) {
      return sendError(reply, err.status, err.code, err.message, err.details);
    }
    app.log.error(err);
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status < 500) return sendError(reply, status, 'BAD_REQUEST', 'Hibás kérés.');
    return sendError(reply, 500, 'INTERNAL', 'Váratlan hiba történt.');
  });

  const webDir = opts.webDistDir === undefined ? WEB_DIST_DIR : opts.webDistDir;
  const hasWeb = webDir !== null && fs.existsSync(`${webDir}/index.html`);
  if (hasWeb) {
    await app.register(fastifyStatic, { root: webDir, wildcard: false });
  }

  app.setNotFoundHandler((req, reply) => {
    // A kliensoldali útvonalak (pl. /beallitasok) az index.html-t kapják.
    if (hasWeb && req.method === 'GET' && !req.url.startsWith('/api/')) {
      return reply.type('text/html').sendFile('index.html');
    }
    return sendError(reply, 404, 'NOT_FOUND', 'Nincs ilyen végpont.');
  });

  return app;
}
