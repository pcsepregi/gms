import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PIKACHU_PASTE = JSON.stringify({
  gms: 'tcgcollector-pokedex',
  v: 1,
  dex: 25,
  allRegions: true,
  cards: [
    {
      id: 101,
      title: 'Pikachu (Scarlet & Violet 063/198)',
      region: 'Intl',
      variants: ['Normal', 'Reverse Holo'],
      image: null,
    },
    {
      id: 102,
      title: 'Pikachu ex (Scarlet ex 033/078)',
      region: 'JP',
      variants: ['Normal Holo'],
      image: null,
    },
  ],
});

test('új Pokémon: névkiegészítés, ellenőrzés, előnézet (a felvételt nem indítja el)', async ({
  page,
}) => {
  await page.goto('/kartyak');
  await page.getByRole('link', { name: 'Új Pokémon' }).click();
  await expect(page.getByRole('heading', { name: 'Új Pokémon felvétele', level: 1 })).toBeVisible();

  const name = page.getByRole('combobox', { name: 'Pokémon neve' });
  await name.fill('pikac');
  await expect(page.getByRole('option', { name: /Pikachu/u })).toBeVisible();
  await page.getByRole('option', { name: /Pikachu/u }).click();
  await expect(name).toHaveValue('Pikachu');

  // A könyvjelző és a TCGcollector-oldal linkje.
  const bookmarklet = page.getByTestId('bookmarklet');
  await expect(bookmarklet).toHaveAttribute('href', /^javascript:/u);
  await expect(
    page.getByRole('link', { name: 'Pikachu megnyitása a TCGcollectoron' }),
  ).toHaveAttribute('href', 'https://www.tcgcollector.com/pokedex/25');

  const paste = page.getByLabel('A könyvjelző által kimásolt szöveg');
  await paste.fill('ez nem jó');
  await expect(page.getByRole('alert')).toContainText('nem a GMS könyvjelző eredménye');

  await paste.fill(PIKACHU_PASTE);
  const preview = page.getByTestId('pokemon-preview');
  await expect(preview).toContainText('2 TCGcollector-lap, 3 variáns, összesen 13 sor');
  await expect(preview).toContainText('Japán');
  await expect(page.getByRole('button', { name: 'Felvétel indítása' })).toBeEnabled();

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('új Pokémon: ismeretlen név és már felvett Pokémon', async ({ page }) => {
  await page.goto('/pokemon/uj');
  const name = page.getByRole('combobox', { name: 'Pokémon neve' });
  await name.fill('Nincsilyen');
  await expect(page.getByText('Válassz egy nevet a listából.')).toBeVisible();
  await expect(page.getByTestId('bookmarklet')).toHaveCount(0);
  await name.fill('lechonk');
  await expect(page.getByTestId('pokemon-exists')).toContainText('már szerepel');
  await expect(page.getByTestId('bookmarklet')).toHaveCount(0);
});

test('Pokémon törlése: két megerősítés, hiba esetén nem töröl (nincs beállított mentési mappa)', async ({
  page,
  request,
}) => {
  const before = ((await (await request.get('/api/cards')).json()) as unknown[]).length;
  await page.goto('/beallitasok');
  const block = page.getByTestId('delete-pokemon');
  await expect(block.getByRole('row', { name: /Lechonk/u })).toBeVisible();

  await block.getByRole('button', { name: 'Törlés: Lechonk' }).click();
  const step1 = page.getByRole('alertdialog');
  await expect(step1).toContainText('Biztosan törlöd: Lechonk?');
  // A Nem gomb a Mégse: semmi nem történik.
  await step1.getByRole('button', { name: 'Nem' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  await block.getByRole('button', { name: 'Törlés: Lechonk' }).click();
  await page.getByRole('button', { name: 'Igen' }).click();
  const step2 = page.getByRole('alertdialog');
  await expect(step2).toContainText('Utolsó megerősítés: Lechonk');
  const run = step2.getByRole('button', { name: 'Törlés mentéssel' });
  await expect(run).toBeDisabled();
  await step2.getByLabel('Megerősítő szó').fill('torolheto');
  await expect(run).toBeDisabled();
  await step2.getByLabel('Megerősítő szó').fill('TÖRÖLHETŐ');
  await expect(run).toBeEnabled();
  await run.click();
  await expect(step2.getByRole('alert')).toContainText('nem töröltem semmit');
  await expect(step2.getByRole('alert')).toContainText('OneDrive');
  await page.keyboard.press('Escape');

  const after = ((await (await request.get('/api/cards')).json()) as unknown[]).length;
  expect(after).toBe(before);
});
