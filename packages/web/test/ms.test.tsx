import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import type { Card, Stats } from '@gms/shared';
import { App } from '../src/App';
import { mockApi, renderWithProviders } from './render';

const health = { ok: true, version: '0.2.0', dbPath: '/x', appTitle: 'Teszt' };
const EN = { id: 1, name: 'English', nameHu: 'Angol', shortCode: 'EN', sortOrder: 1 };

function msCard(id: number, p: Partial<Card> = {}): Card {
  return {
    id,
    displayId: `EN-Eevee-${id}-Normal`,
    owned: false,
    onTheWay: false,
    pokemon: 'Eevee',
    setName: 'Prismatic Evolutions',
    setCode: 'PRE',
    cardNumber: `${id}/131`,
    finish: { id: 1, name: 'Normal', description: null, msGrand: false },
    language: EN,
    note: '',
    image: { status: 'exact', url: null, thumbUrl: null, languageId: null, languageNameHu: null },
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...p,
  };
}

const MS_CARDS = [msCard(1, { owned: true }), msCard(2), msCard(3, { pokemon: 'Umbreon' })];

const MS_STATS: Stats = {
  total: { owned: 1, all: 3, onTheWay: 0 },
  byLanguage: [{ key: 'EN', label: 'Angol', owned: 1, all: 3, ownedByPokemon: { Eevee: 1 } }],
  byPokemon: [
    { key: 'Eevee', label: 'Eevee', owned: 1, all: 2 },
    { key: 'Umbreon', label: 'Umbreon', owned: 0, all: 1 },
  ],
  bySet: [{ key: 'Prismatic Evolutions', label: 'Prismatic Evolutions', owned: 1, all: 3 }],
  byFinish: [{ key: 'Normal', label: 'Normal', owned: 1, all: 3 }],
  tiers: {
    base: { owned: 1, all: 3 },
    master: { owned: 1, all: 3 },
    grand: { owned: 1, all: 3 },
  },
  bySetTier: [
    {
      key: 'Prismatic Evolutions',
      label: 'Prismatic Evolutions',
      logoUrl: null,
      singleMaster: false,
      era: null,
      setCode: null,
      base: { owned: 1, all: 3 },
      master: { owned: 1, all: 3 },
      grand: { owned: 1, all: 3 },
    },
  ],
  closest: [
    { kind: 'language', key: 'EN', label: 'Angol', owned: 1, all: 3, missing: 2 },
    {
      kind: 'set',
      key: 'Prismatic Evolutions',
      label: 'Prismatic Evolutions',
      owned: 1,
      all: 3,
      missing: 2,
    },
  ],
  recent: [],
};

afterEach(() => vi.unstubAllGlobals());

describe('MS menü és áttekintés (T-MS-UI-01)', () => {
  it('az MS áttekintés az MS API-t használja, nyelv- és Pokémon-blokk nélkül', async () => {
    const fetchMock = mockApi({
      '/api/health': { body: health },
      '/api/ms/stats': { body: MS_STATS },
      '/api/ms/cards': { body: MS_CARDS },
    });
    renderWithProviders(<App />, '/ms');

    expect(await screen.findByTestId('hero-owned')).toHaveTextContent('1');
    expect(screen.getByText('1 / 3 kártya megvan')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Nyelvek' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Pokémonok' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Setek' })).toBeInTheDocument();
    // Majdnem kész: csak setek, nyelv nincs.
    const closest = screen.getByRole('heading', { name: 'Majdnem kész' }).closest('section')!;
    expect(within(closest).getByText(/Prismatic Evolutions/u)).toBeInTheDocument();
    expect(within(closest).queryByText(/Angol/u)).toBeNull();
    // A hiányzó lapokra mutató link az MS listára visz.
    const setLink = within(
      screen.getByRole('heading', { name: 'Setek' }).closest('section')!,
    ).getAllByRole('link')[0]!;
    expect(setLink.getAttribute('href')).toMatch(/^\/ms\/kartyak\?/u);
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls).toContain('/api/ms/stats');
    expect(urls).not.toContain('/api/stats');
  });

  it('üres MS: set felvételére mutató link', async () => {
    mockApi({
      '/api/health': { body: health },
      '/api/ms/stats': {
        body: { ...MS_STATS, total: { owned: 0, all: 0, onTheWay: 0 }, bySet: [] },
      },
      '/api/ms/cards': { body: [] },
    });
    renderWithProviders(<App />, '/ms');
    expect(await screen.findByText(/Még nincs felvett set az MS-ben/u)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Set felvétele' })).toHaveAttribute(
      'href',
      '/ms/setek',
    );
  });
});

describe('MS kártyák (T-MS-UI-02)', () => {
  it('lista az MS API-ból: nincs nyelv szűrő és nyelv oszlop, Kártya neve szűrő, Új set', async () => {
    const fetchMock = mockApi({
      '/api/health': { body: health },
      '/api/ms/cards': { body: MS_CARDS },
    });
    renderWithProviders(<App />, '/ms/kartyak');
    expect(await screen.findAllByText('Eevee')).not.toHaveLength(0);
    expect(screen.getByRole('link', { name: 'Új set' })).toHaveAttribute('href', '/ms/setek');
    expect(screen.queryByRole('link', { name: 'Új Pokémon' })).toBeNull();
    expect(screen.getByRole('button', { name: /Kártya neve/u })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Nyelv/u })).toBeNull();
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls).toContain('/api/ms/cards');
    expect(urls).not.toContain('/api/cards');
  });

  it('a megvan jelölés az MS végpontra megy', async () => {
    const fetchMock = mockApi({
      '/api/health': { body: health },
      '/api/ms/cards': { body: MS_CARDS },
      'PUT /api/ms/cards/2/owned': { body: msCard(2, { owned: true }) },
    });
    renderWithProviders(<App />, '/ms/kartyak');
    const btn = await screen.findByRole('button', { name: /^Megvan: Eevee 2\/131/u });
    btn.click();
    await vi.waitFor(() => {
      const puts = fetchMock.mock.calls
        .filter((c) => c[1]?.method === 'PUT')
        .map((c) => String(c[0]));
      expect(puts.some((u) => u.startsWith('/api/ms/cards/'))).toBe(true);
      expect(puts.every((u) => u.startsWith('/api/ms/'))).toBe(true);
    });
  });
});

describe('MS szintek (T-MS-TIER-03)', () => {
  const TIER_CARDS = [
    msCard(1, { owned: true }), // 1/131 Normal → Base
    msCard(2, { cardNumber: '132/131' }), // secret rare → Master
    msCard(3, { finish: { id: 2, name: 'Cosmos Holo', description: null, msGrand: true } }), // Grand
  ];

  it('az áttekintésen a setek éra szerint csoportosítva, az újabb éra elöl látszanak', async () => {
    const set = (label: string, era: string, setCode: string) => ({
      key: label,
      label,
      logoUrl: null,
      singleMaster: false,
      era,
      setCode,
      base: { owned: 0, all: 1 },
      master: { owned: 0, all: 1 },
      grand: { owned: 0, all: 1 },
    });
    mockApi({
      '/api/health': { body: health },
      '/api/ms/stats': {
        body: {
          ...MS_STATS,
          bySetTier: [
            set('Mega Evolution', 'Mega Evolution', 'MEG'),
            set('Journey Together', 'Scarlet & Violet', 'JTG'),
            set('Scarlet & Violet', 'Scarlet & Violet', 'SVI'),
          ],
        },
      },
      '/api/ms/cards': { body: TIER_CARDS },
      'POST /api/ms/sets/logos': { body: { updated: [], missing: [] } },
    });
    renderWithProviders(<App />, '/ms');
    const eras = await screen.findAllByTestId('tier-era');
    expect(eras).toHaveLength(2);
    expect(
      within(eras[0]!).getByRole('heading', { name: 'Mega Evolution', level: 3 }),
    ).toBeTruthy();
    expect(
      within(eras[1]!).getByRole('heading', { name: 'Scarlet & Violet', level: 3 }),
    ).toBeTruthy();
    expect(within(eras[1]!).getAllByTestId('tier-set')).toHaveLength(2);
  });

  it('a Mega Evolution Promos setnél a mellékelt logó áll', async () => {
    mockApi({
      '/api/health': { body: health },
      '/api/ms/stats': {
        body: {
          ...MS_STATS,
          bySetTier: [
            {
              key: 'Mega Evolution Promos',
              label: 'Mega Evolution Promos',
              logoUrl: null,
              singleMaster: true,
              era: 'Mega Evolution',
              setCode: 'MEP',
              base: { owned: 0, all: 0 },
              master: { owned: 0, all: 2 },
              grand: { owned: 0, all: 2 },
            },
          ],
        },
      },
      '/api/ms/cards': { body: TIER_CARDS },
      'POST /api/ms/sets/logos': { body: { updated: [], missing: [] } },
    });
    renderWithProviders(<App />, '/ms');
    const set = await screen.findByTestId('tier-set');
    expect(within(set).getByRole('img', { name: 'Mega Evolution Promos' })).toHaveAttribute(
      'src',
      '/sets/mep.png',
    );
  });

  it('a Scarlet & Violet Promos setnél a mellékelt logó áll a TCGcollector jelvénye helyett', async () => {
    mockApi({
      '/api/health': { body: health },
      '/api/ms/stats': {
        body: {
          ...MS_STATS,
          bySetTier: [
            {
              key: 'Scarlet & Violet Promos',
              label: 'Scarlet & Violet Promos',
              logoUrl: '/api/images/msset11508-c7ca6ebd.webp',
              singleMaster: true,
              era: 'Scarlet & Violet',
              setCode: 'SVP',
              base: { owned: 0, all: 0 },
              master: { owned: 0, all: 2 },
              grand: { owned: 0, all: 2 },
            },
          ],
        },
      },
      '/api/ms/cards': { body: TIER_CARDS },
    });
    renderWithProviders(<App />, '/ms');
    const set = await screen.findByTestId('tier-set');
    expect(within(set).getByRole('img', { name: 'Scarlet & Violet Promos' })).toHaveAttribute(
      'src',
      '/sets/svp.png',
    );
  });

  it('a 30th Celebration kártyáján a set logója mellett a Pikachu-logó áll, egyetlen gyűrűvel', async () => {
    mockApi({
      '/api/health': { body: health },
      '/api/ms/stats': {
        body: {
          ...MS_STATS,
          bySetTier: [
            {
              key: '30th Celebration',
              label: '30th Celebration',
              logoUrl: '/api/images/msset1-aaaaaaaa.webp',
              singleMaster: true,
              era: 'Mega Evolution',
              setCode: '30C',
              base: { owned: 0, all: 0 },
              master: { owned: 1, all: 4 },
              grand: { owned: 1, all: 4 },
            },
          ],
        },
      },
      '/api/ms/cards': { body: TIER_CARDS },
    });
    renderWithProviders(<App />, '/ms');
    const set = await screen.findByTestId('tier-set');
    expect(within(set).getByRole('img', { name: '30th Celebration' })).toBeTruthy();
    expect(within(set).getByTestId('set-extra-logo')).toHaveAttribute(
      'src',
      '/sets/30c-pikachu.png',
    );
    expect(within(set).queryByTestId('tier-base')).toBeNull();
    expect(within(set).getByTestId('tier-master')).toHaveTextContent('1 / 4');
  });

  it('promó setnél egyetlen Master set gyűrű van a három szint helyett', async () => {
    mockApi({
      '/api/health': { body: health },
      '/api/ms/stats': {
        body: {
          ...MS_STATS,
          bySetTier: [
            {
              key: 'Scarlet & Violet Promos',
              label: 'Scarlet & Violet Promos',
              logoUrl: '/api/images/msset11508-aaaaaaaa.webp',
              singleMaster: true,
              era: 'Scarlet & Violet',
              setCode: 'SVP',
              base: { owned: 0, all: 0 },
              master: { owned: 3, all: 6 },
              grand: { owned: 3, all: 6 },
            },
          ],
        },
      },
      '/api/ms/cards': { body: TIER_CARDS },
    });
    renderWithProviders(<App />, '/ms');
    const section = (await screen.findByRole('heading', { name: 'Szintek' })).closest('section')!;
    const set = within(section).getByTestId('tier-set');
    // Csak a logó áll a sávban (alt: a teljes setnév), felirat nincs alatta.
    expect(within(set).getByRole('img', { name: 'Scarlet & Violet Promos' })).toBeTruthy();
    expect(within(set).getByTestId('tier-master')).toHaveTextContent('Master set');
    expect(within(set).getByTestId('tier-master')).toHaveTextContent('3 / 6');
    expect(within(set).queryByTestId('tier-base')).toBeNull();
    expect(within(set).queryByTestId('tier-grand')).toBeNull();
  });

  it('az áttekintésen szintenként látszik a haladás, összesen és setenként', async () => {
    const fetchMock = mockApi({
      '/api/health': { body: health },
      '/api/ms/stats': {
        body: {
          ...MS_STATS,
          tiers: {
            base: { owned: 1, all: 1 },
            master: { owned: 1, all: 2 },
            grand: { owned: 1, all: 3 },
          },
          bySetTier: [
            {
              key: 'Prismatic Evolutions',
              label: 'Prismatic Evolutions',
              logoUrl: '/api/images/msset11641-aaaaaaaa.webp',
              base: { owned: 1, all: 1 },
              master: { owned: 1, all: 2 },
              grand: { owned: 1, all: 3 },
            },
            {
              key: 'Shrouded Fable',
              label: 'Shrouded Fable',
              logoUrl: null,
              base: { owned: 0, all: 1 },
              master: { owned: 0, all: 1 },
              grand: { owned: 0, all: 1 },
            },
          ],
        },
      },
      '/api/ms/cards': { body: TIER_CARDS },
      'POST /api/ms/sets/logos': { body: { updated: [], missing: ['Shrouded Fable'] } },
    });
    renderWithProviders(<App />, '/ms');
    const section = (await screen.findByRole('heading', { name: 'Szintek' })).closest('section')!;
    const sets = within(section).getAllByTestId('tier-set');
    expect(sets).toHaveLength(2);
    // A logóval rendelkező setnél a név helyett a logó áll (a név az alt szöveg).
    expect(within(sets[0]!).getByRole('img', { name: 'Prismatic Evolutions' })).toHaveAttribute(
      'src',
      '/api/images/msset11641-aaaaaaaa.webp',
    );
    expect(within(sets[0]!).queryByText('Prismatic Evolutions')).toBeNull();
    // Logó nélkül a név látszik.
    expect(within(sets[1]!).getByText('Shrouded Fable')).toBeInTheDocument();
    expect(within(sets[1]!).queryByRole('img')).toBeNull();
    // A magyarázó szöveg nincs az Áttekintésen.
    expect(within(section).queryByText(/Setenként a Base szint/u)).toBeNull();
    expect(within(sets[0]!).getByTestId('tier-base')).toHaveTextContent('1 / 1');
    expect(within(sets[0]!).getByTestId('tier-base')).toHaveTextContent('100%');
    expect(within(sets[0]!).getByTestId('tier-master')).toHaveTextContent('1 / 2');
    expect(within(sets[0]!).getByTestId('tier-master')).toHaveTextContent('50%');
    expect(within(sets[0]!).getByTestId('tier-grand')).toHaveTextContent('1 / 3');
    // A 100%-os szint gyűrűje zöld (--complete), a többi marad az alap színen.
    const ringColor = (k: string) =>
      within(sets[0]!).getByTestId(k).querySelector('svg circle[stroke]')?.getAttribute('stroke');
    expect(ringColor('tier-base')).toBe('var(--complete)');
    expect(ringColor('tier-master')).toBe('var(--series-1)');
    const href = within(sets[0]!).getByTestId('tier-master').getAttribute('href')!;
    expect(href).toMatch(/^\/ms\/kartyak\?/u);
    expect(href).toContain('szint=master');
    expect(href).toContain('allapot=hianyzik');
    expect(href).toContain('set=Prismatic+Evolutions');
    // A logó nélküli setnél az oldal egyszer megkéri a logók pótlását.
    await vi.waitFor(() => {
      const posts = fetchMock.mock.calls.filter(
        (c) => c[1]?.method === 'POST' && String(c[0]) === '/api/ms/sets/logos',
      );
      expect(posts).toHaveLength(1);
    });
    // A főkör jelmagyarázatában a „Megvan” szín is szerepel.
    const legend = screen.getByRole('list', { name: 'Jelmagyarázat' });
    expect(within(legend).getByText('Megvan')).toBeInTheDocument();
    expect(within(legend).getByText('Hiányzik')).toBeInTheDocument();
  });

  it('a Kártyák nézetben szint szerint szűrhető, a táblázat mutatja a szintet', async () => {
    mockApi({
      '/api/health': { body: health },
      '/api/ms/cards': { body: TIER_CARDS },
    });
    renderWithProviders(<App />, '/ms/kartyak?szint=master-extra');
    expect(await screen.findByTestId('tier-filter')).toHaveValue('masterExtra');
    expect(await screen.findByText('1 kártya, ebből 1 hiányzik')).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('tier-filter'), { target: { value: 'grandExtra' } });
    expect(await screen.findByText('1 kártya, ebből 1 hiányzik')).toBeInTheDocument();
    expect(document.querySelector('.chips')).toHaveTextContent('Szint: Csak Grand-extra');
    fireEvent.click(screen.getByRole('button', { name: 'Táblázat' }));
    expect(await screen.findAllByTestId('card')).toHaveLength(1);
    expect(screen.getByTestId('card')).toHaveTextContent('Grand Master');
    fireEvent.change(screen.getByTestId('tier-filter'), { target: { value: 'all' } });
    expect(document.querySelector('.chips')).toBeNull();
    expect(await screen.findAllByTestId('card')).toHaveLength(3);
  });

  it('a GMS Kártyák nézetében nincs szint szűrő', async () => {
    mockApi({ '/api/health': { body: health }, '/api/cards': { body: [] } });
    renderWithProviders(<App />, '/kartyak');
    await screen.findByRole('heading', { name: /Kártyák/u });
    expect(screen.queryByTestId('tier-filter')).toBeNull();
  });
});

describe('MS setek (T-MS-UI-03)', () => {
  it('könyvjelző, beillesztés ellenőrzése, előnézet és felvett setek listája', async () => {
    mockApi({
      '/api/health': { body: health },
      '/api/ms/bookmarklet': {
        body: { href: 'javascript:void(0)', setsUrl: 'https://www.tcgcollector.com/sets/intl' },
      },
      '/api/ms/sets/import/status': {
        body: {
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
        },
      },
      '/api/ms/sets': {
        body: [{ id: 1, name: 'Prismatic Evolutions', code: 'PRE', cards: 5, owned: 2 }],
      },
      'POST /api/ms/sets/preview': {
        body: {
          setId: 11641,
          setName: 'Prismatic Evolutions',
          cards: 180,
          variants: 460,
          rows: 460,
          ownedRows: 212,
          newFinishes: ['Jumbo Size'],
          skippedCards: 0,
          intl: true,
          estimatedSeconds: 360,
        },
      },
    });
    renderWithProviders(<App />, '/ms/setek');
    expect(
      await screen.findByRole('heading', { name: 'Setek (MS)', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('bookmarklet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Setlista megnyitása/u })).toHaveAttribute(
      'href',
      'https://www.tcgcollector.com/sets/intl',
    );
    const list = await screen.findByTestId('delete-set');
    expect(within(list).getByText('Prismatic Evolutions')).toBeInTheDocument();
    expect(within(list).getByText('PRE')).toBeInTheDocument();

    const box = screen.getByLabelText('A könyvjelző által kimásolt szöveg');
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(box, { target: { value: '{"gms":"x"}' } });
    const preview = await screen.findByTestId('set-preview');
    expect(preview).toHaveTextContent(
      '180 TCGcollector-lap, 460 variáns, összesen 460 sor az MS-ben.',
    );
    expect(preview).toHaveTextContent('Jumbo Size');
    expect(preview).toHaveTextContent('Ebből 212 sor megvan a TCGcollector-gyűjteményedben');
    expect(screen.getByRole('button', { name: 'Felvétel indítása' })).toBeEnabled();
  });
});

describe('MS szinkron a Beállításokban (T-MS-SYNC-UI-01)', () => {
  it('setlista Szinkronizálás gombbal; előnézet; az eltűnt sor törlése csak megerősítéssel', async () => {
    const calls: string[] = [];
    mockApi({
      '/api/health': { body: health },
      '/api/ms/bookmarklet': {
        body: { href: 'javascript:void(0)', setsUrl: 'https://www.tcgcollector.com/sets/intl' },
      },
      '/api/ms/sets/import/status': {
        body: {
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
        },
      },
      '/api/ms/sets': {
        body: [
          {
            id: 1,
            name: 'Prismatic Evolutions',
            code: 'PRE',
            cards: 5,
            owned: 2,
            logoUrl: null,
            tcUrl: 'https://www.tcgcollector.com/sets/11641',
          },
        ],
      },
      'POST /api/ms/sets/1/sync/preview': {
        body: {
          setId: 1,
          setName: 'Prismatic Evolutions',
          cards: 2,
          unchanged: 4,
          newRows: 2,
          newCards: 2,
          newOwnedRows: 1,
          newFinishes: [],
          skippedCards: 0,
          gone: [
            {
              id: 9,
              displayId: 'PRE-075',
              name: 'Eevee',
              cardNumber: '075/131',
              finish: 'Normal Holo',
              owned: true,
              onTheWay: false,
            },
          ],
          estimatedSeconds: 4,
        },
      },
      'POST /api/ms/sets/1/sync/remove': (init) => {
        calls.push(String(init?.body));
        return { body: { set: 'Prismatic Evolutions', deleted: 1, backupFile: '/x' } };
      },
    });
    renderWithProviders(<App />, '/beallitasok');
    const block = await screen.findByTestId('ms-sync');
    expect(await within(block).findByText('Prismatic Evolutions')).toBeInTheDocument();
    fireEvent.click(
      within(block).getByRole('button', { name: 'Szinkronizálás: Prismatic Evolutions' }),
    );
    expect(screen.getByRole('link', { name: 'Set megnyitása a TCGcollectoron' })).toHaveAttribute(
      'href',
      'https://www.tcgcollector.com/sets/11641',
    );
    fireEvent.change(screen.getByLabelText('A könyvjelző által kimásolt szöveg'), {
      target: { value: '{"gms":"x"}' },
    });
    const preview = await screen.findByTestId('sync-preview');
    expect(preview).toHaveTextContent('2 új sor, 4 változatlan, 1 eltűnt.');
    expect(within(preview).getByRole('button', { name: '2 új sor felvétele' })).toBeEnabled();
    expect(within(preview).getByTestId('sync-gone')).toHaveTextContent('Eevee');

    fireEvent.click(within(preview).getByRole('button', { name: /eltűnt sor törlése/u }));
    expect(calls).toHaveLength(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Igen, törlöm' }));
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    expect(JSON.parse(calls[0]!)).toMatchObject({ confirm: true });
  });
});
