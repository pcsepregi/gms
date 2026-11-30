import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const SET_PASTE = JSON.stringify({
  gms: 'tcgcollector-set',
  v: 1,
  setId: 11999,
  setName: 'Teszt Set',
  cards: [
    {
      id: 301,
      title: 'Bulbasaur (Teszt Set 001/010)',
      region: 'Intl',
      variants: ['Normal', 'Reverse Holo'],
      owned: ['Reverse Holo'],
      image: null,
    },
    {
      id: 302,
      title: 'Ivysaur (Teszt Set 002/010)',
      region: 'Intl',
      variants: ['Normal Holo'],
      image: null,
    },
  ],
});

test('MS áttekintés: a saját MS lapok, nincs nyelv- és Pokémon-blokk', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'MS Áttekintés', exact: true }).click();
  await expect(page).toHaveURL(/\/ms$/u);
  await expect(page.getByTestId('hero-owned')).toHaveText('1');
  await expect(page.getByText('1 / 3 kártya megvan')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nyelvek' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Pokémonok' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Setek' })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('MS kártyák: a GMS-től külön lista, szűrés és megvan jelölés', async ({ page }) => {
  await page.goto('/ms/kartyak');
  await expect(page.getByText('3 kártya, ebből 2 hiányzik')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Új set' })).toBeVisible();
  await expect(page.getByText('Lechonk')).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Keresés' }).fill('umbreon');
  await expect(page.getByText('1 kártya, ebből 1 hiányzik')).toBeVisible();
  await page.getByRole('button', { name: /^Megvan: Umbreon ex/u }).click();
  await expect(page.getByText('1 kártya, ebből 0 hiányzik')).toBeVisible();
  // A GMS listája ettől nem változik.
  await page.goto('/kartyak');
  await expect(page.getByText('Umbreon')).toHaveCount(0);
  await page.goto('/ms');
  await expect(page.getByTestId('hero-owned')).toHaveText('2');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);

  // A közös tesztadatbázis miatt visszaállítjuk az eredeti állapotot (a webkit futás is ezt várja).
  const cards = (await (await page.request.get('/api/ms/cards')).json()) as {
    id: number;
    pokemon: string;
  }[];
  const umbreon = cards.find((c) => c.pokemon === 'Umbreon ex')!;
  const reset = await page.request.put(`/api/ms/cards/${umbreon.id}/owned`, {
    data: { owned: false },
  });
  expect(reset.ok()).toBe(true);
});

test('MS setek: könyvjelző, beillesztés, előnézet (a felvételt nem indítja el), felvett setek', async ({
  page,
}) => {
  await page.goto('/ms/kartyak');
  await page.getByRole('link', { name: 'Új set' }).click();
  await expect(page.getByRole('heading', { name: 'Setek (MS)', level: 1 })).toBeVisible();
  await expect(page.getByTestId('bookmarklet')).toHaveAttribute('href', /^javascript:/u);
  await expect(page.getByTestId('delete-set')).toContainText('Prismatic Evolutions');

  const paste = page.getByLabel('A könyvjelző által kimásolt szöveg');
  await paste.fill('ez nem jó');
  await expect(page.getByRole('alert')).toContainText('nem a GMS set-könyvjelző eredménye');
  await paste.fill(SET_PASTE);
  const preview = page.getByTestId('set-preview');
  await expect(preview).toContainText('2 TCGcollector-lap, 3 variáns, összesen 3 sor az MS-ben');
  await expect(preview).toContainText('Ebből 1 sor megvan a TCGcollector-gyűjteményedben');
  await expect(page.getByRole('button', { name: 'Felvétel indítása' })).toBeEnabled();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
