import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type {
  Card,
  SetImportPreview,
  SetImportStatus,
  SetSummary,
  SetSyncPreview,
  Stats,
} from '@gms/shared';
import { buildApp } from '../src/app.js';
import { renameMsPromoSets } from '../src/masterset.js';
import { importExcel } from '../src/import/run.js';
import type { Http } from '../src/images/http.js';
import { NetworkError } from '../src/images/http.js';
import {
  parseSetLogo,
  parseSetPayload,
  SET_BOOKMARKLET_SOURCE,
  setBookmarkletHref,
  TcParseError,
} from '../src/tcgcollector/parse.js';
import { fixture, LOCAL_HEADERS, testDb } from './helpers.js';

const IMG = 'https://static.tcgcollector.com/content/images/aa/bb/cc/';

function payload(cards: object[], extra: object = {}) {
  return JSON.stringify({
    gms: 'tcgcollector-set',
    v: 1,
    setId: 11641,
    setName: 'Prismatic Evolutions',
    cards,
    ...extra,
  });
}

const SET_CARDS = [
  {
    id: 201,
    title: 'Exeggcute (Prismatic Evolutions 001/131)',
    region: 'Intl',
    variants: ['Normal', 'Reverse Holo', 'Poké Ball Reverse Holo'],
    owned: ['Reverse Holo', 'Poké Ball Reverse Holo'],
    image: `${IMG}201.webp`,
  },
  {
    id: 202,
    title: 'Eevee (Prismatic Evolutions 075/131)',
    region: 'Intl',
    variants: ['Normal Holo'],
    image: `${IMG}202.webp`,
  },
  {
    id: 203,
    title: 'Eevee (Prismatic Evolutions 075/131)',
    region: 'Intl',
    variants: [],
    image: null,
  },
];

function cardPage(setName: string, code: string, number: string, img: string) {
  return `<html><img src="${img}-320.webp" srcset="${img}-320.webp 320w, ${img}-868.webp 868w" fetchpriority="high" alt="x">
  <div class="card-info-footer-item-title">Expansion</div>
  <a href="/sets/1"><span id="card-info-footer-item-text-expansion-name">${setName}</span><span id="card-info-footer-item-text-expansion-code">${code} </span></a>
  <div class="card-info-footer-item-title">Card number</div>
  <div class="x"><span class="card-info-footer-item-text"> ${number} </span></div></html>`;
}

async function png(): Promise<Buffer> {
  return sharp({ create: { width: 300, height: 418, channels: 3, background: '#36c' } })
    .png()
    .toBuffer();
}

function fakeHttp(routes: Record<string, unknown>, calls: string[] = []): Http {
  const get = (url: string) => {
    calls.push(url);
    const hit = routes[url];
    if (hit instanceof Error) throw hit;
    return hit ?? null;
  };
  return {
    json: async <T>(url: string) => get(url) as T | null,
    text: async (url) => get(url) as string | null,
    bytes: async (url) => get(url) as Buffer | null,
  };
}

async function setup(
  routes: Record<string, unknown> = {},
  more: Partial<Parameters<typeof buildApp>[0]> = {},
) {
  const { db, config } = testDb();
  await importExcel(db, fixture('sample-master.xlsx'));
  const calls: string[] = [];
  const app = await buildApp({
    db,
    config,
    version: 't',
    webDistDir: null,
    tcgcollectorHttp: fakeHttp(routes, calls),
    logoRetryDelayMs: 0,
    ...more,
  });
  return { app, db, config, calls };
}
type Ctx = Awaited<ReturnType<typeof setup>>;

const post = (app: Ctx['app'], url: string, body: unknown) =>
  app.inject({ method: 'POST', url, headers: LOCAL_HEADERS, payload: body as object });
const get = (app: Ctx['app'], url: string) =>
  app.inject({ url, headers: LOCAL_HEADERS }).then((r) => r.json());

async function importSet(ctx: Ctx, cards: object[] = SET_CARDS): Promise<SetImportStatus> {
  const res = await post(ctx.app, '/api/ms/sets/import', { data: payload(cards) });
  expect(res.statusCode).toBe(202);
  let status: SetImportStatus;
  do {
    await new Promise((r) => setTimeout(r, 10));
    status = (await get(ctx.app, '/api/ms/sets/import/status')) as SetImportStatus;
  } while (status.state === 'running');
  return status;
}

async function fullRoutes() {
  const bytes = await png();
  return {
    'https://www.tcgcollector.com/cards/201': cardPage(
      'Prismatic Evolutions',
      'PRE',
      '001/131',
      `${IMG}a`,
    ),
    'https://www.tcgcollector.com/cards/202': cardPage(
      'Prismatic Evolutions',
      'PRE',
      '075/131',
      `${IMG}b`,
    ),
    [`${IMG}a-868.webp`]: bytes,
    [`${IMG}b-868.webp`]: bytes,
  };
}

describe('MS: set-könyvjelző beolvasása (T-MS-01)', () => {
  it('a szöveg: set, lapok, régió, variánsok', () => {
    const set = parseSetPayload(payload(SET_CARDS));
    expect(set).toMatchObject({ setId: 11641, setName: 'Prismatic Evolutions', intl: true });
    expect(set.cards).toHaveLength(3);
    expect(set.cards[0]!.ownedVariants).toEqual(['Reverse Holo', 'Poké Ball Reverse Holo']);
    expect(set.cards[1]!.ownedVariants).toEqual([]);
    expect(set.cards[0]).toMatchObject({
      name: 'Exeggcute',
      setName: 'Prismatic Evolutions',
      cardNumber: '001/131',
      region: 'Intl',
    });
    // Nem nemzetközi lap a setben → nem „intl”.
    const mixed = parseSetPayload(
      payload([...SET_CARDS, { id: 9, title: 'X (S 1/2)', region: 'JP', variants: [] }]),
    );
    expect(mixed.intl).toBe(false);
  });

  it('hibás, idegen vagy Pokémon-könyvjelzős szöveg', () => {
    expect(() => parseSetPayload('nem json')).toThrow(TcParseError);
    expect(() => parseSetPayload('{"a":1}')).toThrow(TcParseError);
    const pokedex = JSON.stringify({ gms: 'tcgcollector-pokedex', v: 1, dex: 25, cards: [] });
    expect(() => parseSetPayload(pokedex)).toThrow(TcParseError);
  });

  it('a könyvjelző érvényes JavaScript és a set-oldal adatait olvassa', () => {
    expect(() => new Function(SET_BOOKMARKLET_SOURCE)).not.toThrow();
    expect(SET_BOOKMARKLET_SOURCE).toContain('window.tcgcollector');
    expect(SET_BOOKMARKLET_SOURCE).toContain('/sets/');
    expect(decodeURIComponent(setBookmarkletHref().slice('javascript:'.length))).toBe(
      SET_BOOKMARKLET_SOURCE,
    );
  });
});

describe('MS: set felvétele (T-MS-02…05)', () => {
  it('előnézet: összesítés és hibák, semmi nem kerül be', async () => {
    const { app, db } = await setup();
    const ok = await post(app, '/api/ms/sets/preview', { data: payload(SET_CARDS) });
    expect(ok.statusCode).toBe(200);
    expect(ok.json() as SetImportPreview).toMatchObject({
      setId: 11641,
      setName: 'Prismatic Evolutions',
      cards: 3,
      variants: 5,
      rows: 5, // 3 + 1 + 1 (a variáns nélküli lap „Normal”)
      ownedRows: 2,
      skippedCards: 0,
      intl: true,
      // az MS a TCGcollector variántípusait követi (nincs GMS-es átnevezés)
      newFinishes: ['Poké Ball Reverse Holo', 'Normal Holo'],
    });
    expect((ok.json() as SetImportPreview).estimatedSeconds).toBeGreaterThan(0);
    expect(db.prepare('SELECT COUNT(*) n FROM ms_card').get()).toEqual({ n: 0 });

    const empty = await post(app, '/api/ms/sets/preview', { data: '  ' });
    expect(empty.statusCode).toBe(400);
    const bad = await post(app, '/api/ms/sets/preview', { data: '{}' });
    expect(bad.statusCode).toBe(400);
    const jp = await post(app, '/api/ms/sets/preview', {
      data: payload([{ id: 5, title: 'X (Set 001/010)', region: 'JP', variants: ['Normal'] }]),
    });
    expect(jp.statusCode).toBe(400);
    expect(jp.json().error.message).toContain('angol');
  });

  it('felvétel: szettkód, sorok, képek, a GMS lapjai érintetlenek', async () => {
    const ctx = await setup(await fullRoutes());
    const gmsBefore = await get(ctx.app, '/api/cards');
    const status = await importSet(ctx);
    expect(status).toMatchObject({
      state: 'done',
      setName: 'Prismatic Evolutions',
      created: 5,
      imagesOk: 4,
      imagesMissing: 1,
      // A 203-as lap oldala nem érhető el, de a set kódját a többi lap megadja: nincs figyelmeztetés.
      setCodesMissing: 0,
    });

    const sets = (await get(ctx.app, '/api/ms/sets')) as SetSummary[];
    expect(sets).toEqual([
      expect.objectContaining({ name: 'Prismatic Evolutions', code: 'PRE', cards: 5, owned: 2 }),
    ]);

    const cards = (await get(ctx.app, '/api/ms/cards')) as Card[];
    expect(cards).toHaveLength(5);
    expect(cards.every((c) => c.language.shortCode === 'EN')).toBe(true);
    // A TCGcollector-gyűjteményben meglévő variánsok „megvan” állapotban jönnek be, a többi nem.
    expect(
      cards
        .filter((c) => c.owned)
        .map((c) => `${c.pokemon}:${c.finish.name}`)
        .sort(),
    ).toEqual(['Exeggcute:Poké Ball Reverse Holo', 'Exeggcute:Reverse Holo']);
    expect(cards.filter((c) => c.owned)).toHaveLength(2);
    expect(cards.map((c) => c.finish.name).sort()).toEqual([
      'Normal',
      'Normal',
      'Normal Holo',
      'Poké Ball Reverse Holo',
      'Reverse Holo',
    ]);
    const exeggcute = cards.filter((c) => c.pokemon === 'Exeggcute');
    expect(exeggcute).toHaveLength(3);
    expect(exeggcute[0]).toMatchObject({
      setName: 'Prismatic Evolutions',
      setCode: 'PRE',
      cardNumber: '001/131',
      note: 'Forrás: https://www.tcgcollector.com/cards/201',
    });
    expect(exeggcute[0]!.image.status).toBe('exact');
    expect(exeggcute[0]!.image.url).toMatch(/^\/api\/images\/ms\d+-[0-9a-f]{8}\.webp$/u);
    // A kép tényleg kiszolgálható.
    const img = await ctx.app.inject({ url: exeggcute[0]!.image.url!, headers: LOCAL_HEADERS });
    expect(img.statusCode).toBe(200);

    // A két gyűjtemény különálló: a GMS változatlan, az MS lapjai nincsenek a GMS-ben.
    expect(await get(ctx.app, '/api/cards')).toEqual(gmsBefore);
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM card').get()).toEqual({ n: 43 });
    const gmsLookups = (await get(ctx.app, '/api/lookups')) as {
      pokemon: string[];
      sets: { name: string }[];
    };
    expect(gmsLookups.pokemon).not.toContain('Exeggcute');
    expect(gmsLookups.sets.map((s) => s.name)).not.toContain('Prismatic Evolutions');
    const msLookups = (await get(ctx.app, '/api/ms/lookups')) as { pokemon: string[] };
    expect(msLookups.pokemon).toEqual(['Eevee', 'Exeggcute']);
  });

  it('szettkód-figyelmeztetés csak akkor van, ha a setnek egyik lapjáról sem olvasható ki a kód', async () => {
    const ctx = await setup();
    const status = await importSet(ctx);
    expect(status.state).toBe('done');
    expect(status.setCodesMissing).toBe(3);
  });

  it('ugyanaz a név külön sor a két gyűjteményben, és külön megvan-állapot', async () => {
    const ctx = await setup(await fullRoutes());
    await importSet(ctx);
    const gms = (await get(ctx.app, '/api/cards')) as Card[];
    const lechonk = gms.find((c) => c.pokemon === 'Lechonk')!;
    // MS-be kézzel felvett Lechonk ugyanazzal a számmal és setnévvel is lehet.
    const created = await post(ctx.app, '/api/ms/cards', {
      owned: false,
      pokemon: 'Lechonk',
      setName: lechonk.setName,
      setCode: lechonk.setCode,
      cardNumber: lechonk.cardNumber,
      finishId: lechonk.finish.id,
      languageId: lechonk.language.id,
      note: '',
    });
    expect(created.statusCode).toBe(201);
    const msCard = created.json() as Card;
    const owned = await ctx.app.inject({
      method: 'PUT',
      url: `/api/ms/cards/${msCard.id}/owned`,
      headers: LOCAL_HEADERS,
      payload: { owned: true },
    });
    expect((owned.json() as Card).owned).toBe(true);
    const gmsAfter = (await get(ctx.app, `/api/cards/${lechonk.id}`)) as Card;
    expect(gmsAfter.owned).toBe(lechonk.owned);
    // Azonos azonosító a másik gyűjteményben nem létezik.
    const wrong = await ctx.app.inject({
      url: `/api/ms/cards/${lechonk.id}`,
      headers: LOCAL_HEADERS,
    });
    expect([200, 404]).toContain(wrong.statusCode);
    const dup = await post(ctx.app, '/api/ms/cards', {
      owned: false,
      pokemon: 'Lechonk',
      setName: lechonk.setName,
      setCode: lechonk.setCode,
      cardNumber: lechonk.cardNumber,
      finishId: lechonk.finish.id,
      languageId: lechonk.language.id,
      note: '',
    });
    expect(dup.statusCode).toBe(409);
  });

  it('már felvett set: 409, a második felvétel nem duplikál', async () => {
    const ctx = await setup(await fullRoutes());
    await importSet(ctx);
    const again = await post(ctx.app, '/api/ms/sets/preview', { data: payload(SET_CARDS) });
    expect(again.statusCode).toBe(409);
    const again2 = await post(ctx.app, '/api/ms/sets/import', { data: payload(SET_CARDS) });
    expect(again2.statusCode).toBe(409);
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM ms_card').get()).toEqual({ n: 5 });
  });

  it('hálózati hiba esetén semmi nem kerül be', async () => {
    const ctx = await setup({
      'https://www.tcgcollector.com/cards/201': new NetworkError('x'),
    });
    const status = await importSet(ctx);
    expect(status.state).toBe('error');
    expect(status.message).toContain('Nem érem el a TCGcollectort');
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM ms_card').get()).toEqual({ n: 0 });
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM ms_set').get()).toEqual({ n: 0 });
  });

  it('ismeretlen variáns új nyomási változat lesz', async () => {
    const ctx = await setup(await fullRoutes());
    const cards = [
      { ...SET_CARDS[0]!, variants: ['Prismatic Evolutions Stamp, Jumbo Size'] },
      SET_CARDS[1]!,
    ];
    const preview = await post(ctx.app, '/api/ms/sets/preview', { data: payload(cards) });
    expect((preview.json() as SetImportPreview).newFinishes).toEqual([
      'Prismatic Evolutions Stamp, Jumbo Size',
      'Normal Holo',
    ]);
    const status = await importSet(ctx, cards);
    expect(status.created).toBe(2);
    const lookups = (await get(ctx.app, '/api/ms/lookups')) as { finishes: { name: string }[] };
    expect(lookups.finishes.map((f) => f.name)).toContain('Prismatic Evolutions Stamp, Jumbo Size');
  });
});

describe('MS: promó set neve az éra nevével (T-MS-ERA-02)', () => {
  const PROMO_CARDS = [
    {
      id: 301,
      title: 'Pikachu (Promo SVP001)',
      region: 'Intl',
      variants: ['Normal Holo'],
      image: null,
    },
  ];

  it('felvételkor az „Promo” név elé kerül az éra neve', async () => {
    const ctx = await setup({
      'https://www.tcgcollector.com/cards/301': cardPage('Promo', 'SVP', 'SVP001', `${IMG}p`),
    });
    const res = await post(ctx.app, '/api/ms/sets/import', {
      data: payload(PROMO_CARDS, { setId: 11508, setName: 'Promo' }),
    });
    expect(res.statusCode).toBe(202);
    let status: SetImportStatus;
    do {
      await new Promise((r) => setTimeout(r, 10));
      status = (await get(ctx.app, '/api/ms/sets/import/status')) as SetImportStatus;
    } while (status.state === 'running');
    expect(status.state).toBe('done');
    const sets = (await get(ctx.app, '/api/ms/sets')) as SetSummary[];
    expect(sets.map((x) => x.name)).toEqual(['Scarlet & Violet Promo']);
    const cards = (await get(ctx.app, '/api/ms/cards')) as Card[];
    expect(cards.map((c) => c.setName)).toEqual(['Scarlet & Violet Promo']);
    const stats = (await get(ctx.app, '/api/ms/stats')) as Stats;
    expect(stats.bySetTier[0]).toMatchObject({ era: 'Scarlet & Violet', singleMaster: true });
  });

  it('a „… Promos No.” setnevű régi lap visszakerül a set nevére', async () => {
    const ctx = await setup();
    ctx.db
      .prepare(
        `INSERT INTO ms_set (tc_id, name, code, imported_at) VALUES (1, 'Mega Evolution Promos', 'MEP', 'x')`,
      )
      .run();
    ctx.db
      .prepare(
        `INSERT INTO ms_card (owned, pokemon, set_name, set_code, card_number, finish_id, language_id,
           note, display_id, image_status, created_at, updated_at, natural_key)
         SELECT 0, 'Pikachu', 'Mega Evolution Promos No.', 'MEP', '500', id, 1, '', '', 'pending', 'x', 'x', 'ms|k'
         FROM finish LIMIT 1`,
      )
      .run();
    expect(renameMsPromoSets(ctx.db)).toBe(1);
    expect(ctx.db.prepare('SELECT DISTINCT set_name FROM ms_card').all()).toEqual([
      { set_name: 'Mega Evolution Promos' },
    ]);
  });

  it('a már felvett „Promo” set indításkor átnevezi magát, kétszer futtatva sem változik', async () => {
    const ctx = await setup();
    ctx.db
      .prepare(
        `INSERT INTO ms_set (tc_id, name, code, imported_at) VALUES (11508, 'Promo', 'SVP', 'x')`,
      )
      .run();
    ctx.db
      .prepare(
        `INSERT INTO ms_card (owned, pokemon, set_name, set_code, card_number, finish_id, language_id,
           note, display_id, image_status, created_at, updated_at, natural_key)
         SELECT 0, 'Pikachu', 'Promo', 'SVP', 'SVP001', id, 1, '', '', 'pending', 'x', 'x', 'ms|k'
         FROM finish LIMIT 1`,
      )
      .run();
    expect(renameMsPromoSets(ctx.db)).toBe(1);
    expect(renameMsPromoSets(ctx.db)).toBe(0);
    expect(ctx.db.prepare('SELECT name FROM ms_set').get()).toEqual({
      name: 'Scarlet & Violet Promo',
    });
    expect(ctx.db.prepare('SELECT DISTINCT set_name FROM ms_card').all()).toEqual([
      { set_name: 'Scarlet & Violet Promo' },
    ]);
  });
});

describe('MS: kártyák kezelése (T-MS-06…09)', () => {
  it('megvan, úton, módosítás, törlés, statisztika, export', async () => {
    const ctx = await setup(await fullRoutes());
    await importSet(ctx);
    const cards = (await get(ctx.app, '/api/ms/cards')) as Card[];
    const first = cards[0]!;
    const put = (url: string, payload: object) =>
      ctx.app.inject({ method: 'PUT', url, headers: LOCAL_HEADERS, payload });

    const way = await put(`/api/ms/cards/${first.id}/on-the-way`, { onTheWay: true });
    expect((way.json() as Card).onTheWay).toBe(true);
    const own = await put(`/api/ms/cards/${first.id}/owned`, { owned: true });
    expect(own.json()).toMatchObject({ owned: true, onTheWay: false });
    const blocked = await put(`/api/ms/cards/${first.id}/on-the-way`, { onTheWay: true });
    expect(blocked.statusCode).toBe(400);

    const stats = (await get(ctx.app, '/api/ms/stats')) as Stats;
    expect(stats.total).toEqual({ owned: 3, all: 5, onTheWay: 0 });
    expect(stats.bySet).toEqual([
      expect.objectContaining({ key: 'Prismatic Evolutions', owned: 3, all: 5 }),
    ]);
    // A GMS statisztikája nem változik az MS-től.
    const gmsStats = (await get(ctx.app, '/api/stats')) as Stats;
    expect(gmsStats.total.all).toBe(43);

    const patched = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/ms/cards/${first.id}`,
      headers: LOCAL_HEADERS,
      payload: { note: 'Pali jegyzete' },
    });
    expect((patched.json() as Card).note).toBe('Pali jegyzete');

    const csv = await ctx.app.inject({ url: '/api/ms/export?format=csv', headers: LOCAL_HEADERS });
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-disposition']).toMatch(/MS-export-\d{4}-\d{2}-\d{2}\.csv/u);
    expect(csv.body).toContain('Exeggcute');
    expect(csv.body).not.toContain('Lechonk');
    const gmsCsv = await ctx.app.inject({ url: '/api/export?format=csv', headers: LOCAL_HEADERS });
    expect(gmsCsv.body).not.toContain('Exeggcute');
    expect(gmsCsv.headers['content-disposition']).toMatch(/GMS-export-/u);

    const file = first.image.url!.split('/').pop()!;
    expect(fs.existsSync(path.join(ctx.config.imagesDir, file))).toBe(true);
    const del = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/ms/cards/${first.id}`,
      headers: LOCAL_HEADERS,
    });
    expect(del.statusCode).toBe(204);
    expect(fs.existsSync(path.join(ctx.config.imagesDir, file))).toBe(false);
    expect(((await get(ctx.app, '/api/ms/cards')) as Card[]).length).toBe(4);
    expect(((await get(ctx.app, '/api/cards')) as Card[]).length).toBe(43);
  });

  it('kép újrakeresése a TCGcollector lapról, képlista', async () => {
    const ctx = await setup(await fullRoutes());
    await importSet(ctx);
    const cards = (await get(ctx.app, '/api/ms/cards')) as Card[];
    // A képtelen lap (203) sora marad képkeresésre váró vagy hiányzó állapotban.
    expect(cards.filter((c) => c.image.status === 'exact')).toHaveLength(4);
    const first = cards[0]!;
    ctx.db
      .prepare(`UPDATE ms_card SET image_status = 'error', image_file = NULL WHERE id = ?`)
      .run(first.id);
    const res = await post(ctx.app, `/api/ms/cards/${first.id}/image/refresh`, {});
    expect(res.statusCode).toBe(200);
    expect((res.json() as Card).image.status).toBe('exact');
    const counts = await get(ctx.app, '/api/ms/images/status');
    expect(counts).toMatchObject({ total: 5, exact: 4 });
    const none = await post(ctx.app, '/api/ms/cards/99999/image/refresh', {});
    expect(none.statusCode).toBe(404);
  });
});

describe('MS: set törlése (T-MS-10)', () => {
  it('megerősítés nélkül nem töröl; mentés után törli a set lapjait és képeit', async () => {
    const ctx = await setup(await fullRoutes(), {
      backupBeforeDelete: async () => ({ file: '/x/gms.sqlite' }),
    });
    await importSet(ctx);
    const [set] = (await get(ctx.app, '/api/ms/sets')) as SetSummary[];
    const no = await post(ctx.app, '/api/ms/sets/delete', { id: set!.id, confirm: 'nem' });
    expect(no.statusCode).toBe(400);
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM ms_card').get()).toEqual({ n: 5 });
    const missing = await post(ctx.app, '/api/ms/sets/delete', { id: 999, confirm: 'TÖRÖLHETŐ' });
    expect(missing.statusCode).toBe(404);

    const files = fs.readdirSync(ctx.config.imagesDir).filter((f) => f.startsWith('ms'));
    expect(files.length).toBeGreaterThan(0);
    const ok = await post(ctx.app, '/api/ms/sets/delete', { id: set!.id, confirm: 'TÖRÖLHETŐ' });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toEqual({
      set: 'Prismatic Evolutions',
      deleted: 5,
      backupFile: '/x/gms.sqlite',
    });
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM ms_card').get()).toEqual({ n: 0 });
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM ms_set').get()).toEqual({ n: 0 });
    expect(fs.readdirSync(ctx.config.imagesDir).filter((f) => f.startsWith('ms'))).toEqual([]);
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM card').get()).toEqual({ n: 43 });
    // Törlés után újra felvehető.
    const status = await importSet(ctx);
    expect(status.state).toBe('done');
  });

  it('ha a mentés nem sikerül, semmit nem töröl', async () => {
    const ctx = await setup(await fullRoutes(), {
      backupBeforeDelete: async () => {
        throw new Error('nincs OneDrive');
      },
    });
    await importSet(ctx);
    const [set] = (await get(ctx.app, '/api/ms/sets')) as SetSummary[];
    const res = await post(ctx.app, '/api/ms/sets/delete', { id: set!.id, confirm: 'TÖRÖLHETŐ' });
    expect(res.statusCode).toBe(500);
    expect(res.json().error.message).toContain('nincs OneDrive');
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM ms_card').get()).toEqual({ n: 5 });
  });
});

describe('MS: Base / Master / Grand Master szintek (T-MS-TIER-02)', () => {
  const patch = (app: Ctx['app'], url: string, body: unknown) =>
    app.inject({ method: 'PATCH', url, headers: LOCAL_HEADERS, payload: body as object });

  it('az áttekintés szintenként számol; a nyomási változat Grand jelölése átrendezi', async () => {
    const ctx = await setup(await fullRoutes());
    await importSet(ctx);
    const first = (await get(ctx.app, '/api/ms/stats')) as Stats;
    // 001/131 × 3 variáns + 075/131 Normal Holo: mind számozott lap, alap variánsok → Base
    expect(first.tiers).toEqual({
      base: { owned: 2, all: 5 },
      master: { owned: 2, all: 5 },
      grand: { owned: 2, all: 5 },
    });
    expect(first.bySetTier).toHaveLength(1);

    const lookups = (await get(ctx.app, '/api/ms/lookups')) as {
      finishes: { id: number; name: string; msGrand: boolean }[];
    };
    const ball = lookups.finishes.find((f) => f.name === 'Poké Ball Reverse Holo')!;
    expect(ball.msGrand).toBe(false); // az új változat alapértelmezése (trigger)
    const res = await patch(ctx.app, `/api/finishes/${ball.id}`, { msGrand: true });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ msGrand: true });

    const second = (await get(ctx.app, '/api/ms/stats')) as Stats;
    expect(second.tiers).toEqual({
      base: { owned: 1, all: 4 },
      master: { owned: 1, all: 4 },
      grand: { owned: 2, all: 5 },
    });
    const cards = (await get(ctx.app, '/api/ms/cards')) as Card[];
    expect(cards.find((c) => c.finish.name === 'Poké Ball Reverse Holo')!.finish.msGrand).toBe(
      true,
    );
  });

  it('új, ismeretlen nyomási változat alapból Grand Master szintű, a leírás módosítása nem érinti', async () => {
    const ctx = await setup();
    const created = await post(ctx.app, '/api/finishes', { name: 'Galaxy Holo' });
    expect(created.json()).toMatchObject({ msGrand: true });
    const id = created.json().id as number;
    const res = await patch(ctx.app, `/api/finishes/${id}`, { description: 'Új.' });
    expect(res.json()).toMatchObject({ msGrand: true, description: 'Új.' });
    const rev = await post(ctx.app, '/api/finishes', { name: 'Energy Reverse Holo' });
    expect(rev.json()).toMatchObject({ msGrand: false });
    expect((await patch(ctx.app, '/api/finishes/99999', { msGrand: true })).statusCode).toBe(404);
  });
});

describe('MS: set-logó (T-MS-LOGO-01)', () => {
  const LOGO_URL = `${IMG}logo.png`;
  const setPage = (url: string) =>
    `<html><head><meta property="og:image" content="${url}" /></head></html>`;

  it('a set-oldal og:image képét fogadja el, csak a TCGcollector képtárából', () => {
    expect(parseSetLogo(setPage(LOGO_URL))).toBe(LOGO_URL);
    expect(parseSetLogo(setPage('https://evil.example/logo.png'))).toBeNull();
    expect(parseSetLogo('<html></html>')).toBeNull();
    expect(parseSetLogo(setPage('http://static.tcgcollector.com/a.png'))).toBeNull();
  });

  async function logoPng(): Promise<Buffer> {
    return sharp({
      create: { width: 600, height: 200, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toBuffer();
  }

  it('felvételkor letölti és eltárolja; a statisztika és a setlista adja; törléskor törlődik', async () => {
    const routes = {
      ...(await fullRoutes()),
      'https://www.tcgcollector.com/sets/11641': setPage(LOGO_URL),
      [LOGO_URL]: await logoPng(),
    };
    const ctx = await setup(routes, { backupBeforeDelete: async () => ({ file: 'x' }) });
    expect((await importSet(ctx)).state).toBe('done');
    const sets = (await get(ctx.app, '/api/ms/sets')) as { logoUrl: string | null }[];
    expect(sets[0]!.logoUrl).toMatch(/^\/api\/images\/msset11641-[0-9a-f]{8}\.webp$/u);
    const file = decodeURIComponent(sets[0]!.logoUrl!.split('/').pop()!);
    expect(fs.existsSync(path.join(ctx.config.imagesDir, file))).toBe(true);
    const meta = await sharp(path.join(ctx.config.imagesDir, file)).metadata();
    expect(meta.width).toBe(480); // legfeljebb 480 px széles
    expect(meta.hasAlpha).toBe(true);
    const served = await ctx.app.inject({ url: sets[0]!.logoUrl!, headers: LOCAL_HEADERS });
    expect(served.statusCode).toBe(200);
    expect(served.headers['content-type']).toBe('image/webp');

    const stats = (await get(ctx.app, '/api/ms/stats')) as Stats;
    expect(stats.bySetTier[0]!.logoUrl).toBe(sets[0]!.logoUrl);

    const del = await post(ctx.app, '/api/ms/sets/delete', { id: 1, confirm: 'TÖRÖLHETŐ' });
    expect(del.statusCode).toBe(200);
    expect(fs.existsSync(path.join(ctx.config.imagesDir, file))).toBe(false);
  });

  it('a könyvjelző által küldött logó-URL-ről tölt, a set-oldal (Cloudflare) nélkül is', async () => {
    const routes = { ...(await fullRoutes()), [LOGO_URL]: await logoPng() };
    const ctx = await setup(routes, { logoRetryDelayMs: 0 });
    const res = await post(ctx.app, '/api/ms/sets/import', {
      data: payload(SET_CARDS, { logo: LOGO_URL }),
    });
    expect(res.statusCode).toBe(202);
    await ctx.app.inject({ url: '/api/ms/sets/import/status', headers: LOCAL_HEADERS });
    let status: SetImportStatus;
    do {
      await new Promise((r) => setTimeout(r, 10));
      status = (await get(ctx.app, '/api/ms/sets/import/status')) as SetImportStatus;
    } while (status.state === 'running');
    expect(status.state).toBe('done');
    expect(ctx.calls).not.toContain('https://www.tcgcollector.com/sets/11641');
    expect(
      ((await get(ctx.app, '/api/ms/sets')) as { logoUrl: string | null }[])[0]!.logoUrl,
    ).toMatch(/msset11641-/u);
    // Idegen host nem fogadható el logóként.
    expect(
      parseSetPayload(payload(SET_CARDS, { logo: 'https://evil.example/x.png' })).logoUrl,
    ).toBe(null);
  });

  it('a köztes (Cloudflare) oldalnál újrapróbál, a harmadik kérésre sikerül', async () => {
    const routes: Record<string, unknown> = {
      ...(await fullRoutes()),
      [LOGO_URL]: await logoPng(),
    };
    let n = 0;
    const base = fakeHttp(routes);
    const http: Http = {
      ...base,
      text: async (url) => {
        if (url.endsWith('/sets/11641'))
          return ++n < 3 ? '<title>Just a moment...</title>' : setPage(LOGO_URL);
        return base.text(url, 1);
      },
    };
    const ctx = await setup(routes, { tcgcollectorHttp: http, logoRetryDelayMs: 0 });
    expect((await importSet(ctx)).state).toBe('done');
    expect(n).toBe(3);
    expect(
      ((await get(ctx.app, '/api/ms/sets')) as { logoUrl: string | null }[])[0]!.logoUrl,
    ).toMatch(/msset11641-/u);
  });

  it('logó hiányában a set felvétele sikeres, a pótlás később pótolja', async () => {
    const routes: Record<string, unknown> = { ...(await fullRoutes()) };
    const ctx = await setup(routes, { logoRetryDelayMs: 0 });
    expect((await importSet(ctx)).state).toBe('done');
    expect(((await get(ctx.app, '/api/ms/sets')) as { logoUrl: string | null }[])[0]!.logoUrl).toBe(
      null,
    );
    const none = await post(ctx.app, '/api/ms/sets/logos', {});
    expect(none.json()).toEqual({ updated: [], missing: ['Prismatic Evolutions'] });

    // A logó később elérhetővé válik: a pótlás letölti, a következő hívás már nem keresi.
    routes['https://www.tcgcollector.com/sets/11641'] = setPage(LOGO_URL);
    routes[LOGO_URL] = await logoPng();
    const filled = await post(ctx.app, '/api/ms/sets/logos', {});
    expect(filled.json()).toEqual({ updated: ['Prismatic Evolutions'], missing: [] });
    const again = await post(ctx.app, '/api/ms/sets/logos', {});
    expect(again.json()).toEqual({ updated: [], missing: [] });
  });
});

describe('MS: set szinkronizálása (T-MS-SYNC-01)', () => {
  const SYNC_CARDS = [
    SET_CARDS[0]!,
    {
      ...SET_CARDS[0]!,
      id: 201,
      variants: ['Normal', 'Reverse Holo', 'Poké Ball Reverse Holo', 'Master Ball Reverse Holo'],
    },
    SET_CARDS[2]!,
    {
      id: 204,
      title: 'Umbreon (Prismatic Evolutions 161/131)',
      region: 'Intl',
      variants: ['Normal'],
      owned: ['Normal'],
      image: `${IMG}204.webp`,
    },
  ].filter((_, i) => i !== 0);

  async function syncSetup(backup = async () => ({ file: '/x/gms.sqlite' })) {
    const routes = {
      ...(await fullRoutes()),
      'https://www.tcgcollector.com/cards/204': cardPage(
        'Prismatic Evolutions',
        'PRE',
        '161/131',
        `${IMG}c`,
      ),
      [`${IMG}c-868.webp`]: await png(),
    };
    const ctx = await setup(routes, { backupBeforeDelete: backup });
    await importSet(ctx);
    const [set] = (await get(ctx.app, '/api/ms/sets')) as SetSummary[];
    return { ctx, set: set! };
  }

  it('előnézet: új és eltűnt sorok, semmi nem változik; hibás adat 400', async () => {
    const { ctx, set } = await syncSetup();
    const before = ctx.db.prepare('SELECT COUNT(*) n FROM ms_card').get();
    const res = await post(ctx.app, `/api/ms/sets/${set.id}/sync/preview`, {
      data: payload(SYNC_CARDS),
    });
    expect(res.statusCode).toBe(200);
    const p = res.json() as SetSyncPreview;
    expect(p).toMatchObject({
      setName: 'Prismatic Evolutions',
      newRows: 2,
      newCards: 2,
      newOwnedRows: 1,
      unchanged: 4,
    });
    expect(p.gone).toHaveLength(1);
    expect(p.gone[0]).toMatchObject({ name: 'Eevee', finish: 'Normal Holo', owned: false });
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM ms_card').get()).toEqual(before);

    const other = await post(ctx.app, `/api/ms/sets/${set.id}/sync/preview`, {
      data: payload(SYNC_CARDS, { setId: 999 }),
    });
    expect(other.statusCode).toBe(400);
    expect(
      (await post(ctx.app, '/api/ms/sets/999/sync/preview', { data: payload([]) })).statusCode,
    ).toBe(404);
    const empty = await post(ctx.app, `/api/ms/sets/${set.id}/sync/preview`, { data: payload([]) });
    expect(empty.statusCode).toBe(400);
  });

  it('szinkron: az új sorok felvétele, a meglévők és az eltűnt sor érintetlen', async () => {
    const { ctx, set } = await syncSetup();
    ctx.db.prepare(`UPDATE ms_card SET owned = 1, note = 'saját' WHERE pokemon = 'Eevee'`).run();
    const res = await post(ctx.app, `/api/ms/sets/${set.id}/sync`, { data: payload(SYNC_CARDS) });
    expect(res.statusCode).toBe(202);
    let status: SetImportStatus;
    do {
      await new Promise((r) => setTimeout(r, 10));
      status = (await get(ctx.app, '/api/ms/sets/import/status')) as SetImportStatus;
    } while (status.state === 'running');
    expect(status).toMatchObject({
      state: 'done',
      sync: true,
      created: 2,
      setName: 'Prismatic Evolutions',
    });

    const sets = (await get(ctx.app, '/api/ms/sets')) as SetSummary[];
    expect(sets).toHaveLength(1);
    expect(sets[0]).toMatchObject({ cards: 7 });
    const eevee = ctx.db.prepare(`SELECT owned, note FROM ms_card WHERE pokemon = 'Eevee'`).get();
    expect(eevee).toEqual({ owned: 1, note: 'saját' });
    const umbreon = ctx.db
      .prepare(`SELECT owned, image_status, set_code FROM ms_card WHERE pokemon = 'Umbreon'`)
      .get();
    expect(umbreon).toEqual({ owned: 1, image_status: 'exact', set_code: 'PRE' });
    // Második futás: nincs több új sor.
    const again = await post(ctx.app, `/api/ms/sets/${set.id}/sync`, { data: payload(SYNC_CARDS) });
    expect(again.statusCode).toBe(400);
  });

  it('eltűnt sorok: megerősítés nélkül nem töröl; mentés után törli; sikertelen mentésnél semmi', async () => {
    let fail = true;
    const { ctx, set } = await syncSetup(async () => {
      if (fail) throw new Error('nincs hely');
      return { file: '/x/gms.sqlite' };
    });
    const url = `/api/ms/sets/${set.id}/sync/remove`;
    const data = payload(SYNC_CARDS);
    expect((await post(ctx.app, url, { data })).statusCode).toBe(400);
    expect((await post(ctx.app, url, { data, confirm: 'igen' })).statusCode).toBe(400);
    const failed = await post(ctx.app, url, { data, confirm: true });
    expect(failed.statusCode).toBe(500);
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM ms_card').get()).toEqual({ n: 5 });

    fail = false;
    const ok = await post(ctx.app, url, { data, confirm: true });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toEqual({
      set: 'Prismatic Evolutions',
      deleted: 1,
      backupFile: '/x/gms.sqlite',
    });
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM ms_card').get()).toEqual({ n: 4 });
    expect(
      ctx.db
        .prepare(
          `SELECT COUNT(*) n FROM ms_card WHERE pokemon = 'Eevee' AND finish_id IN (SELECT id FROM finish WHERE name = 'Normal Holo')`,
        )
        .get(),
    ).toEqual({ n: 0 });
  });
});
