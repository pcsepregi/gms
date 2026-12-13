import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Telefonméretű nézet (K-20, S-79): 390 × 844, a szintetikus fixture-rel.
const PAGES = [
  '/',
  '/kartyak',
  '/kartyak/uj',
  '/binder',
  '/ms',
  '/ms/kartyak',
  '/ms/setek',
  '/pokemon/uj',
  '/beallitasok',
];

async function noOverflow(page: Page) {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(w[0]).toBeLessThanOrEqual(w[1]);
}

test.describe('mobil nézet (S-79)', () => {
  for (const url of PAGES) {
    test(`T-MOB-01: ${url} nem csúszik ki vízszintesen`, async ({ page }) => {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      await noOverflow(page);
    });
  }

  test('T-MOB-02: alsó tabsáv, GMS | MS váltó', async ({ page }) => {
    await page.goto('/');
    const tabs = page.getByRole('navigation', { name: 'Fő menü' });
    await expect(tabs.getByRole('link')).toHaveText([
      'Áttekintés',
      'Kártyák',
      'Binder',
      'Beállítások',
    ]);
    await page.getByRole('link', { name: 'MS', exact: true }).click();
    await expect(tabs.getByRole('link')).toHaveText([
      'Áttekintés',
      'Kártyák',
      'Setek',
      'Beállítások',
    ]);
    await tabs.getByRole('link', { name: 'Kártyák' }).click();
    await expect(page).toHaveURL(/\/ms\/kartyak/);
  });

  test('T-MOB-03: szűrő alsó lap élő találatszámmal és chippel', async ({ page }) => {
    await page.goto('/kartyak');
    await expect(page.getByTestId('card').first()).toBeVisible();
    await page.getByRole('button', { name: 'Szűrők' }).click();
    const sheet = page.getByRole('group', { name: 'Szűrők' });
    await expect(sheet.getByRole('button', { name: '43 találat mutatása' })).toBeVisible();
    await sheet.getByRole('button', { name: /^Nyelv/ }).click();
    await sheet.getByLabel(/Német/).click();
    await expect(sheet.getByLabel(/Német/)).toBeChecked();
    await sheet.getByRole('button', { name: '4 találat mutatása' }).click();
    await expect(page.getByTestId('card')).toHaveCount(4);
    await expect(page.getByRole('list', { name: 'Aktív szűrők' })).toContainText('Német');
  });

  test('T-MOB-04: sorlista, megvan jelölés, részletek teljes képernyőn', async ({ page }) => {
    await page.goto('/kartyak');
    await page.evaluate(() => localStorage.setItem('gms.cardView', 'table'));
    await page.reload();
    await expect(page.getByTestId('card-list')).toBeVisible();
    const row = page.getByTestId('card').first();
    const box = await row.getByRole('checkbox').first().boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(24);
    await row.getByRole('link').click();
    const panel = page.getByRole('dialog');
    await expect(panel).toBeVisible();
    expect((await panel.boundingBox())!.width).toBeGreaterThanOrEqual(389);
    await page.evaluate(() => localStorage.removeItem('gms.cardView'));
  });

  test('T-MOB-05: Továbbiak menü: export és rendezés', async ({ page }) => {
    await page.goto('/kartyak');
    await page.getByRole('button', { name: 'Továbbiak' }).click();
    await expect(page.getByRole('button', { name: 'Excel (XLSX)' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Új Pokémon' })).toBeVisible();
  });

  test('T-MOB-06: binder 3 oszlop', async ({ page }) => {
    await page.goto('/binder');
    const cols = await page
      .getByTestId('binder-grid')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(cols).toBe(3);
  });

  test('T-MOB-07: axe a Kártyák oldalon', async ({ page }) => {
    await page.goto('/kartyak');
    await expect(page.getByTestId('card').first()).toBeVisible();
    const res = await new AxeBuilder({ page }).analyze();
    expect(res.violations).toEqual([]);
  });
});
