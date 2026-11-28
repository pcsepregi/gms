import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// A szintetikus fixture: 43 kártya → 4 binderoldal (12 zseb oldalanként).
test.describe('binder nézet', () => {
  test('3 × 4-es oldalak, lapozás és oldalszám', async ({ page }) => {
    await page.goto('/binder');
    await expect(page.getByTestId('binder-page-title')).toHaveText('1. oldal');
    await expect(page.getByTestId('binder-summary')).toContainText('4 oldal, 43 lap');
    const grid = page.getByTestId('binder-grid');
    await expect(grid.locator('> li')).toHaveCount(12);
    // a hiányzó lap is ott van a helyén, jelölve
    await expect(grid.locator('[data-owned=false]').first()).toContainText('Hiányzik');

    await page.getByRole('button', { name: 'Következő oldal' }).click();
    await expect(page.getByTestId('binder-page-title')).toHaveText('2. oldal');
    await expect(page).toHaveURL(/oldal=2/);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('binder-page-title')).toHaveText('4. oldal');
    await expect(page.getByRole('button', { name: 'Következő oldal' })).toBeDisabled();
    // az utolsó oldal üres zsebekkel teli 12
    await expect(grid.locator('> li')).toHaveCount(12);
    await expect(page.getByTestId('pocket-empty')).toHaveCount(48 - 43);
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('binder-page-title')).toHaveText('3. oldal');
  });

  test('a nemzetközi blokk elöl van, a nyelvi változatok egymás után', async ({ page }) => {
    await page.goto('/binder');
    await expect(page.getByTestId('pocket').first()).toBeVisible();
    const langs = await page.getByTestId('pocket').locator('.pocket-lang').allTextContents();
    const intl = new Set(['EN', 'DE', 'FR', 'IT', 'ES', 'PT', 'LA']);
    // az első oldalon a nemzetközi lapok jönnek, ázsiai csak utánuk
    const firstAsian = langs.findIndex((l) => !intl.has(l));
    if (firstAsian >= 0) expect(langs.slice(firstAsian).every((l) => !intl.has(l))).toBe(true);
    expect(intl.has(langs[0]!)).toBe(true);
  });

  test('nyelvszűrő: csak a megfelelő oldalak, a valódi oldalszámmal', async ({ page }) => {
    await page.goto('/binder');
    await page.getByRole('button', { name: /^Nyelv/ }).click();
    await page.getByRole('checkbox', { name: /Japán/ }).click();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/nyelv=JA/);
    const title = page.getByTestId('binder-page-title');
    await expect(title).not.toHaveText('1. oldal');
    await expect(
      page.locator('[data-testid=pocket][data-dim=false] .pocket-lang').first(),
    ).toHaveText('JA');
    const dimmedLangs = await page
      .locator('[data-testid=pocket][data-dim=true] .pocket-lang')
      .allTextContents();
    expect(dimmedLangs).not.toContain('JA');
  });

  test('Pokémon-választás: külön binder csak abból a Pokémonból, saját oldalszámozással', async ({
    page,
  }) => {
    await page.goto('/binder?oldal=3');
    await page.getByRole('button', { name: /^Pokémon/ }).click();
    const option = page.getByRole('checkbox', { name: /^Lechonk/ });
    await option.click();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/pokemon=Lechonk/);
    await expect(page).not.toHaveURL(/oldal=/);
    await expect(page.getByTestId('binder-page-title')).toHaveText('1. oldal');
    await expect(page.getByTestId('binder-summary')).toContainText('Lechonk:');
    // nincs halványított zseb: a binderben csak Lechonk lapok vannak
    await expect(page.locator('[data-testid=pocket][data-dim=true]')).toHaveCount(0);
    const names = await page.getByTestId('pocket').locator('.ph-name').allTextContents();
    expect(names.length).toBeGreaterThan(0);
    expect(new Set(names)).toEqual(new Set(['Lechonk']));
  });

  test('akadálymentesség (axe)', async ({ page }) => {
    await page.goto('/binder');
    await expect(page.getByTestId('binder-grid')).toBeVisible();
    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations).toEqual([]);
  });
});
