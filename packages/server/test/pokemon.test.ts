import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type {
  Card,
  PokedexName,
  PokemonImportPreview,
  PokemonImportStatus,
  PokemonSummary,
} from '@gms/shared';
import { buildApp } from '../src/app.js';
import { importExcel } from '../src/import/run.js';
import type { Http } from '../src/images/http.js';
import { NetworkError } from '../src/images/http.js';
import { TcgcollectorProvider } from '../src/images/tcgcollector.js';
import { ImageCollector } from '../src/images/collector.js';
import type { ImageResolver } from '../src/images/resolver.js';
import { findPokemon, localName, pokedex } from '../src/pokedex.js';
import {
  BOOKMARKLET_SOURCE,
  bookmarkletHref,
  decodeEntities,
  parseCardPage,
  parsePayload,
  parseTitle,
  TcParseError,
} from '../src/tcgcollector/parse.js';
import { buildPlan } from '../src/tcgcollector/plan.js';
import { fixture, LOCAL_HEADERS, testDb } from './helpers.js';

const IMG = 'https://static.tcgcollector.com/content/images/aa/bb/cc/';

function payload(cards: object[], dex = 25, extra: object = {}) {
  return JSON.stringify({ gms: 'tcgcollector-pokedex', v: 1, dex, cards, ...extra });
}

const SAMPLE_CARDS = [
  {
    id: 101,
    title: 'Pikachu (Scarlet &amp; Violet 063/198)',
    region: 'Intl',
    variants: ['Normal', 'Reverse Holo', 'EB Games', 'Shiny Sparkle'],
    image: `${IMG}101.webp`,
  },
  {
    id: 102,
    title: 'Pikachu ex (Scarlet ex 033/078)',
    region: 'JP',
    variants: ['Normal Holo'],
    image: `${IMG}102.webp`,
  },
  {
    id: 103,
    title: 'Pikachu (Gem Pack Vol. 1 (CN) 0001/05)',
    region: 'CN',
    variants: [],
    image: null,
  },
  {
    id: 104,
    title: 'Pikachu (Mystery Set 001/010)',
    region: 'TH',
    variants: ['Normal'],
    image: null,
  },
];

function cardPage(setName: string, code: string, number: string, img: string) {
  return `<html><img src="${img}-320.webp" srcset="${img}-320.webp 320w, ${img}-868.webp 868w, ${img}-640.webp 640w" fetchpriority="high" alt="x">
  <div class="card-info-footer-item-title">Expansion</div>
  <a href="/sets/1"><span id="card-info-footer-item-text-expansion-name">${setName}</span><span id="card-info-footer-item-text-expansion-code">${code} </span></a>
  <div class="card-info-footer-item-title">Card number</div>
  <div class="x"><span class="card-info-footer-item-text"> ${number} </span></div></html>`;
}

async function png(): Promise<Buffer> {
  return sharp({ create: { width: 300, height: 418, channels: 3, background: '#c33' } })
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
    ...more,
  });
  return { app, db, config, calls };
}

const post = (app: Awaited<ReturnType<typeof setup>>['app'], url: string, payload: unknown) =>
  app.inject({ method: 'POST', url, headers: LOCAL_HEADERS, payload: payload as object });

describe('Pokémon-névlista', () => {
  it('1025 Pokémon, angol és ázsiai nevekkel', () => {
    const list = pokedex();
    expect(list).toHaveLength(1025);
    expect(list[0]).toMatchObject({ dex: 1, en: 'Bulbasaur' });
    expect(findPokemon(' pikachu ')?.dex).toBe(25);
    expect(findPokemon('Mr. Mime')?.dex).toBe(122);
    expect(findPokemon('Nincsilyen')).toBeNull();
    expect(localName('Pikachu', 'ja')).toBe('ピカチュウ');
    expect(localName('Pikachu', 'zh-tw')).toBe('皮卡丘');
    expect(localName('Pikachu', 'th')).toBeNull();
    expect(new Set(list.map((p) => p.dex)).size).toBe(1025);
  });
});

describe('TCGcollector beolvasás', () => {
  it('a lap címéből név, szett és szám', () => {
    expect(parseTitle('Pikachu (Scarlet &amp; Violet 063/198)')).toEqual({
      name: 'Pikachu',
      setName: 'Scarlet & Violet',
      cardNumber: '063/198',
    });
    expect(parseTitle('Lechonk (Happy Set: A &amp; B (Happy Pack) 041/049)')).toEqual({
      name: 'Lechonk',
      setName: 'Happy Set: A & B (Happy Pack)',
      cardNumber: '041/049',
    });
    expect(parseTitle('Pikachu at the Museum (Mega Evolution Promos No. 500)')).toEqual({
      name: 'Pikachu at the Museum',
      setName: 'Mega Evolution Promos',
      cardNumber: '500',
    });
    expect(parseTitle('Valami')).toEqual({ name: 'Valami', setName: '', cardNumber: '' });
    expect(decodeEntities('a&#039;b&#x41;&nbsp;&foo;')).toBe("a'bA &foo;");
  });

  it('a könyvjelző szövege: régió, variánsok, csak TCGcollector kép', () => {
    const data = parsePayload(payload(SAMPLE_CARDS));
    expect(data.dex).toBe(25);
    expect(data.allRegions).toBe(true);
    expect(data.cards[0]).toMatchObject({
      id: 101,
      region: 'Intl',
      setName: 'Scarlet & Violet',
      image: `${IMG}101.webp`,
    });
    expect(data.cards[3]!.region).toBeNull();
    const evil = parsePayload(
      payload([
        {
          id: 1,
          title: 'X (Y 1/2)',
          region: 'intl',
          variants: [],
          image: 'https://evil.example/x.png',
        },
      ]),
    );
    expect(evil.cards[0]!.image).toBeNull();
    expect(evil.cards[0]!.region).toBe('Intl');
  });

  it('hibás vagy idegen szöveg', () => {
    expect(() => parsePayload('hello')).toThrow(TcParseError);
    expect(() => parsePayload('{"gms":"más"}')).toThrow(TcParseError);
  });

  it('a lap oldalából szettkód, szám és a legnagyobb kép', () => {
    expect(parseCardPage(cardPage('Scarlet &amp; Violet', 'SVI', '063/198', `${IMG}p`))).toEqual({
      setName: 'Scarlet & Violet',
      setCode: 'SVI',
      cardNumber: '063/198',
      image: `${IMG}p-868.webp`,
    });
    expect(parseCardPage('<html></html>')).toEqual({
      setName: null,
      setCode: null,
      cardNumber: null,
      image: null,
    });
  });

  it('a könyvjelző érvényes JavaScript és a TCGcollector adatait olvassa', () => {
    expect(() => new Function(BOOKMARKLET_SOURCE)).not.toThrow();
    expect(BOOKMARKLET_SOURCE).toContain('window.tcgcollector');
    expect(decodeURIComponent(bookmarkletHref().slice('javascript:'.length))).toBe(
      BOOKMARKLET_SOURCE,
    );
  });
});

describe('felvételi terv', () => {
  it('nemzetközi lap → 6 nyelv; variánsok a meglévő nyomási változatokra', async () => {
    const { db } = testDb();
    await importExcel(db, fixture('sample-master.xlsx'));
    const plan = buildPlan(db, 'Pikachu', parsePayload(payload(SAMPLE_CARDS)));
    expect(plan.cards).toHaveLength(3);
    expect(plan.skippedCards).toBe(1);
    // Intl: 4 variáns × 6 nyelv; JP: 1; CN: variáns nélkül "Normal" × 1
    expect(plan.rows).toHaveLength(26);
    expect(plan.variantCount).toBe(6);
    expect(plan.byLanguage.map((l) => l.shortCode)).toEqual([
      'EN',
      'FR',
      'DE',
      'IT',
      'ES',
      'PT',
      'JA',
      'ZHS',
    ]);
    const names = new Set(plan.rows.map((r) => r.finishName));
    expect(names.has('Normal')).toBe(true);
    expect(plan.newFinishes).toContain('Shiny Sparkle');
    expect(plan.rows.filter((r) => r.imageExact).map((r) => r.languageCode)).toEqual(
      expect.arrayContaining(['EN', 'JA', 'ZHS']),
    );
    expect(plan.rows.find((r) => r.languageCode === 'DE')!.imageExact).toBe(false);
  });
});

describe('API: új Pokémon', () => {
  it('névlista, felvett Pokémonok, könyvjelző', async () => {
    const { app } = await setup();
    const names = (
      await app.inject({ url: '/api/pokedex', headers: LOCAL_HEADERS })
    ).json() as PokedexName[];
    expect(names).toHaveLength(1025);
    expect(names[24]).toEqual({ dex: 25, name: 'Pikachu' });
    const mine = (
      await app.inject({ url: '/api/pokemon', headers: LOCAL_HEADERS })
    ).json() as PokemonSummary[];
    expect(mine.map((p) => p.name)).toEqual(['Lechonk', 'Oinkologne', 'Oinkologne ex']);
    expect(mine.reduce((a, p) => a + p.cards, 0)).toBe(43);
    const bm = (
      await app.inject({ url: '/api/tcgcollector/bookmarklet', headers: LOCAL_HEADERS })
    ).json();
    expect(bm.href.startsWith('javascript:')).toBe(true);
    expect(bm.pokedexUrl).toBe('https://www.tcgcollector.com/pokedex/');
  });

  it('előnézet: hibák és összesítés', async () => {
    const { app } = await setup();
    const bad = await post(app, '/api/pokemon/preview', { pokemon: 'Nincsilyen', data: '' });
    expect(bad.statusCode).toBe(400);
    const exists = await post(app, '/api/pokemon/preview', { pokemon: 'lechonk', data: '' });
    expect(exists.statusCode).toBe(409);
    expect(exists.json().error.code).toBe('EXISTS');
    expect(exists.json().error.message).toContain('már szerepel');
    const noData = await post(app, '/api/pokemon/preview', { pokemon: 'Pikachu', data: ' ' });
    expect(noData.statusCode).toBe(400);
    const garbage = await post(app, '/api/pokemon/preview', { pokemon: 'Pikachu', data: 'abc' });
    expect(garbage.json().error.message).toContain('könyvjelző');
    const other = await post(app, '/api/pokemon/preview', {
      pokemon: 'Pikachu',
      data: payload(SAMPLE_CARDS, 26),
    });
    expect(other.statusCode).toBe(400);
    expect(other.json().error.message).toContain('#26');
    const empty = await post(app, '/api/pokemon/preview', {
      pokemon: 'Pikachu',
      data: payload([SAMPLE_CARDS[3]!]),
    });
    expect(empty.statusCode).toBe(400);

    const ok = await post(app, '/api/pokemon/preview', {
      pokemon: 'pikachu',
      data: payload(SAMPLE_CARDS, 25, { allRegions: false }),
    });
    expect(ok.statusCode).toBe(200);
    const p = ok.json() as PokemonImportPreview;
    expect(p).toMatchObject({
      pokemon: 'Pikachu',
      dex: 25,
      cards: 3,
      variants: 6,
      rows: 26,
      skippedCards: 1,
      allRegions: false,
      estimatedSeconds: 6,
    });
    expect(p.byRegion).toEqual([
      { region: 'Intl', cards: 1 },
      { region: 'JP', cards: 1 },
      { region: 'CN', cards: 1 },
    ]);
  });

  it('felvétel: szettkód, sorok, képek; a képgyűjtő addig vár', async () => {
    const bytes = await png();
    const routes = {
      'https://www.tcgcollector.com/cards/101': cardPage(
        'Scarlet &amp; Violet',
        'SVI',
        '063/198',
        `${IMG}a`,
      ),
      'https://www.tcgcollector.com/cards/102': cardPage(
        'Scarlet ex',
        'SV1S',
        '033/078',
        `${IMG}b`,
      ),
      // 103: a lapoldal nem érhető el (pl. 403) → nincs szettkód, a rácskép sincs → képkereső
      [`${IMG}a-868.webp`]: bytes,
      [`${IMG}b-868.webp`]: bytes,
    };
    const held: string[] = [];
    const collector = {
      hold: (p: string) => held.push(p),
      release: (p: string) => held.push(`-${p}`),
      kick: () => undefined,
    } as unknown as ImageCollector;
    const { app, db, config, calls } = await setup(routes, { collector });
    const res = await post(app, '/api/pokemon/import', {
      pokemon: 'Pikachu',
      data: payload(SAMPLE_CARDS),
    });
    expect(res.statusCode).toBe(202);
    expect((res.json() as PokemonImportStatus).state).toBe('running');
    const busy = await post(app, '/api/pokemon/import', {
      pokemon: 'Pikachu',
      data: payload(SAMPLE_CARDS),
    });
    expect(busy.statusCode).toBe(409);

    let status: PokemonImportStatus;
    do {
      await new Promise((r) => setTimeout(r, 10));
      status = (
        await app.inject({ url: '/api/pokemon/import/status', headers: LOCAL_HEADERS })
      ).json();
    } while (status.state === 'running');
    expect(status).toMatchObject({
      state: 'done',
      pokemon: 'Pikachu',
      created: 26,
      imagesOk: 25,
      imagesMissing: 1,
      setCodesMissing: 1,
    });
    expect(held).toEqual(['Pikachu', '-Pikachu']);
    expect(calls.filter((c) => c.includes('/cards/'))).toHaveLength(3);
    // Egy lap képe egyszer töltődik le, a 6 nyelvhez is.
    expect(calls.filter((c) => c === `${IMG}a-868.webp`)).toHaveLength(1);

    const cards = (
      await app.inject({ url: '/api/cards', headers: LOCAL_HEADERS })
    ).json() as Card[];
    const pika = cards.filter((c) => c.pokemon === 'Pikachu');
    expect(pika).toHaveLength(26);
    const en = pika.find((c) => c.language.shortCode === 'EN' && c.finish.name === 'Normal')!;
    expect(en).toMatchObject({
      owned: false,
      setName: 'Scarlet & Violet',
      setCode: 'SVI',
      cardNumber: '063/198',
      note: 'Forrás: https://www.tcgcollector.com/cards/101',
      image: { status: 'exact' },
    });
    const de = pika.find((c) => c.language.shortCode === 'DE' && c.finish.name === 'Normal')!;
    expect(de.image).toMatchObject({ status: 'fallback', languageNameHu: 'Angol' });
    const jp = pika.find((c) => c.language.shortCode === 'JA')!;
    expect(jp).toMatchObject({
      setCode: 'SV1S',
      finish: { name: 'Holo' },
      image: { status: 'exact' },
    });
    const cn = pika.find((c) => c.language.shortCode === 'ZHS')!;
    expect(cn).toMatchObject({ setCode: null, image: { status: 'pending' } });
    // A mintában nincs EB Games bélyeges változat, ezért újként kerül be.
    expect(pika.some((c) => c.finish.name === 'EB Games')).toBe(true);
    expect(pika.some((c) => c.finish.name === 'Shiny Sparkle')).toBe(true);
    expect(new Set(pika.map((c) => c.displayId)).size).toBe(26);
    expect(fs.readdirSync(config.imagesDir).length).toBe(50);
    const saved = db
      .prepare('SELECT tc_id, set_code, image_url FROM tcgcollector_card ORDER BY tc_id')
      .all();
    expect(saved).toEqual([
      { tc_id: 101, set_code: 'SVI', image_url: `${IMG}a-868.webp` },
      { tc_id: 102, set_code: 'SV1S', image_url: `${IMG}b-868.webp` },
      { tc_id: 103, set_code: null, image_url: null },
    ]);

    // Másodszor már "ez már van".
    const again = await post(app, '/api/pokemon/preview', {
      pokemon: 'Pikachu',
      data: payload(SAMPLE_CARDS),
    });
    expect(again.statusCode).toBe(409);
    await app.close();
  });

  it('felvétel: hálózati hiba esetén semmi nem kerül be', async () => {
    const { app, db } = await setup({
      'https://www.tcgcollector.com/cards/101': new NetworkError('offline'),
    });
    await post(app, '/api/pokemon/import', { pokemon: 'Pikachu', data: payload(SAMPLE_CARDS) });
    let status: PokemonImportStatus;
    do {
      await new Promise((r) => setTimeout(r, 10));
      status = (
        await app.inject({ url: '/api/pokemon/import/status', headers: LOCAL_HEADERS })
      ).json();
    } while (status.state === 'running');
    expect(status.state).toBe('error');
    expect(status.message).toContain('Semmi nem került be');
    expect(db.prepare(`SELECT COUNT(*) AS n FROM card WHERE pokemon = 'Pikachu'`).get()).toEqual({
      n: 0,
    });
  });
});

describe('API: Pokémon törlése', () => {
  it('megerősítés nélkül, ismeretlen névvel nem töröl', async () => {
    let backups = 0;
    const { app } = await setup(
      {},
      { backupBeforeDelete: async () => ({ file: `b${++backups}` }) },
    );
    const noConfirm = await post(app, '/api/pokemon/delete', {
      pokemon: 'Lechonk',
      confirm: 'torolheto',
    });
    expect(noConfirm.statusCode).toBe(400);
    expect(noConfirm.json().error.message).toContain('TÖRÖLHETŐ');
    const unknown = await post(app, '/api/pokemon/delete', {
      pokemon: 'Pikachu',
      confirm: 'TÖRÖLHETŐ',
    });
    expect(unknown.statusCode).toBe(404);
    expect(backups).toBe(0);
  });

  it('ha a mentés nem sikerül, semmit nem töröl, és megmondja az okát', async () => {
    const { app, db } = await setup(
      {},
      {
        backupBeforeDelete: async () => {
          throw new Error('Nincs beállítva OneDrive mappa');
        },
      },
    );
    const res = await post(app, '/api/pokemon/delete', {
      pokemon: 'Lechonk',
      confirm: 'TÖRÖLHETŐ',
    });
    expect(res.statusCode).toBe(500);
    expect(res.json().error).toMatchObject({ code: 'BACKUP_FAILED' });
    expect(res.json().error.message).toContain('Nincs beállítva OneDrive mappa');
    expect(db.prepare(`SELECT COUNT(*) AS n FROM card`).get()).toEqual({ n: 43 });
  });

  it('mentés után törli a Pokémon összes lapját és képét', async () => {
    const { app, db, config } = await setup(
      {},
      { backupBeforeDelete: async () => ({ file: '/x/gms-2026.sqlite' }) },
    );
    const before = (
      db.prepare(`SELECT COUNT(*) AS n FROM card WHERE pokemon = 'Oinkologne'`).get() as {
        n: number;
      }
    ).n;
    fs.mkdirSync(config.imagesDir, { recursive: true });
    const id = (
      db.prepare(`SELECT id FROM card WHERE pokemon = 'Oinkologne' LIMIT 1`).get() as { id: number }
    ).id;
    const file = `${id}-0123abcd.webp`;
    fs.writeFileSync(path.join(config.imagesDir, file), 'x');
    db.prepare(`UPDATE card SET image_file = ?, image_status = 'exact' WHERE id = ?`).run(file, id);
    db.prepare(
      `INSERT INTO tcgcollector_card (tc_id, pokemon, region, set_name, card_number, fetched_at)
       VALUES (1, 'Oinkologne', 'Intl', 'S', '1/2', 'x')`,
    ).run();
    const res = await post(app, '/api/pokemon/delete', {
      pokemon: 'oinkologne',
      confirm: 'TÖRÖLHETŐ',
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      pokemon: 'Oinkologne',
      deleted: before,
      backupFile: '/x/gms-2026.sqlite',
    });
    expect(db.prepare(`SELECT COUNT(*) AS n FROM card`).get()).toEqual({ n: 43 - before });
    expect(db.prepare(`SELECT COUNT(*) AS n FROM tcgcollector_card`).get()).toEqual({ n: 0 });
    expect(fs.existsSync(path.join(config.imagesDir, file))).toBe(false);
    const mine = (
      await app.inject({ url: '/api/pokemon', headers: LOCAL_HEADERS })
    ).json() as PokemonSummary[];
    expect(mine.map((p) => p.name)).toEqual(['Lechonk', 'Oinkologne ex']);
  });

  it('a valódi mentés: beállított mappa nélkül hibát ad', async () => {
    const { app } = await setup();
    const res = await post(app, '/api/pokemon/delete', {
      pokemon: 'Lechonk',
      confirm: 'TÖRÖLHETŐ',
    });
    expect(res.statusCode).toBe(500);
    expect(res.json().error.message).toContain('OneDrive');
  });
});

describe('képforrás: felvett TCGcollector lapok', () => {
  it('Pokémon, szám és szett(kód) alapján, régiónként', async () => {
    const { db } = testDb();
    db.prepare(
      `INSERT INTO tcgcollector_card (tc_id, pokemon, region, set_name, set_code, card_number, image_url, fetched_at)
       VALUES (7, 'Pikachu', 'JP', 'Scarlet ex', 'SV1S', '033/078', 'https://static.tcgcollector.com/x.webp', 't')`,
    ).run();
    const p = new TcgcollectorProvider(db);
    const q = {
      id: 1,
      pokemon: 'pikachu',
      setName: 'Akármi',
      setCode: 'sv1s',
      cardNumber: '33/078',
      note: '',
      languageCode: 'ja',
    };
    expect(await p.findImage(q, 'ja')).toEqual({
      url: 'https://static.tcgcollector.com/x.webp',
      source: 'https://www.tcgcollector.com/cards/7',
    });
    expect(await p.findImage({ ...q, setCode: null, setName: 'Scarlet ex' }, 'ja')).not.toBeNull();
    expect(await p.findImage(q, 'ko')).toBeNull();
    expect(await p.findImage(q, 'de')).toBeNull();
    expect(await p.findImage({ ...q, cardNumber: '034/078' }, 'ja')).toBeNull();
  });
});

describe('képgyűjtő: visszatartott Pokémon', () => {
  it('a visszatartott Pokémon függő sorait kihagyja', async () => {
    const { db, config } = testDb();
    await importExcel(db, fixture('sample-master.xlsx'));
    const seen: string[] = [];
    const resolver = {
      resolve: async (q: { pokemon: string }) => {
        seen.push(q.pokemon);
        return { kind: 'none' };
      },
    } as unknown as ImageResolver;
    const c = new ImageCollector({ db, imagesDir: config.imagesDir, resolver });
    c.hold('Lechonk');
    await c.idle();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen).not.toContain('Lechonk');
    c.release('Lechonk');
    await c.idle();
    expect(seen).toContain('Lechonk');
  });
});

describe('variánsnév-megfeleltetés', () => {
  it('az alias a meglévő nyomási változatra mutat', async () => {
    const { db } = testDb();
    await importExcel(db, fixture('sample-master.xlsx'));
    db.prepare(
      `INSERT INTO finish (name, sort_order) VALUES ('Stamped – EB Games (Reverse Holo)', 99)`,
    ).run();
    const plan = buildPlan(
      db,
      'Pikachu',
      parsePayload(payload([{ ...SAMPLE_CARDS[0]!, variants: ['eb games', 'NORMAL'] }])),
    );
    expect(new Set(plan.rows.map((r) => r.finishName))).toEqual(
      new Set(['Stamped – EB Games (Reverse Holo)', 'Normal']),
    );
    expect(plan.newFinishes).toEqual([]);
  });
});
