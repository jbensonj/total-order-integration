import { test, expect, type Page } from '@playwright/test';

const target = '3.2-phase-1:character:SL_39';
const account = ['monochrome: 0', 'polychrome: 3200', 'encrypted_tapes: 10', 'currency_per_pull: 160',
  'character_pity: 17', 'Pull totals:', 'Example - 4 pulls'].join('\n');

async function chooseAccount(page: Page, content: string) {
  const input = page.getByLabel('Account text file', { exact: true });
  if (!await input.isVisible()) await page.getByText('Import an older balance file', { exact: true }).click();
  await input.setInputFiles({ name: 'example.txt', mimeType: 'text/plain', buffer: Buffer.from(content) });
}

async function enterSavings(page: Page, polychrome: number, tapes: number, monochrome: number, residual: number) {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Polychrome', { exact: true }).fill(String(polychrome));
  await dialog.getByLabel('Encrypted Master Tapes', { exact: true }).fill(String(tapes));
  await dialog.getByLabel('Monochrome', { exact: true }).fill(String(monochrome));
  await dialog.getByLabel('Residual Signals', { exact: true }).fill(String(residual));
  await dialog.getByRole('button', { name: 'Save balance', exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-09-10T12:00:00Z'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pull Planner', exact: true })).toBeVisible();
});

test('banner selection, forecast, archive and maintenance preview work together', async ({ page }) => {
  const total = page.getByTestId('forecast-total');
  await expect(total).toBeHidden();
  await expect(page.locator('.forecast input')).toHaveCount(0);
  const assumptions = page.getByRole('button', { name: 'Forecast assumptions' });
  await assumptions.focus();
  await assumptions.press('Enter');
  await expect(assumptions).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.forecast').getByRole('note')).toContainText('assumed until you enter savings');
  await assumptions.press('Escape');
  await expect(total).toBeHidden();
  await page.getByRole('button', { name: 'Import account' }).click();
  await enterSavings(page, 0, 240, 0, 0);
  await expect(total).toHaveText('240');
  const character = page.getByTestId('tile-' + target);
  await character.getByRole('button').first().click();
  await expect(total).toHaveText('140');
  await page.getByRole('spinbutton', { name: 'Claret Flint copy count' }).fill('2');
  await expect(total).toHaveText('40');
  const engine = page.getByTestId('tile-3.2-phase-1:engine:14161');
  await engine.getByRole('button').first().click();
  await expect(total).toHaveText('-40');
  await assumptions.click();
  await expect(total).toBeVisible();
  await expect(page.locator('.forecast').getByRole('note')).toContainText('Largest planned shortfall');
  await assumptions.click();
  await expect(character).toContainText('2 copies');
  await page.getByRole('button', { name: 'Show previous banners' }).click();
  await expect(page.getByRole('heading', { name: 'Patch 1.0', exact: true })).toBeAttached();
  await page.getByRole('button', { name: 'Hide previous banners' }).click();
  await page.getByLabel('Transition preview').selectOption('maintenance');
  await expect(page.getByText(/Maintenance · Patch 3.2/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Account', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Exit preview' }).click();
  await expect(total).toHaveText('-40');
});

test('local import validates before saving, records pulls and survives reload and reimport', async ({ page }) => {
  await page.getByRole('button', { name: 'Import account' }).click();
  await chooseAccount(page, 'monochrome: 0');
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('polychrome');
  await chooseAccount(page, account);
  await page.getByLabel(/These are my current balances/).check();
  await page.getByRole('button', { name: 'Save account' }).click();
  await expect(page.getByTestId('forecast-total')).toHaveText('30');

  await page.getByTestId('tile-' + target).getByRole('button').first().click();
  await page.getByRole('button', { name: 'Record result' }).click();
  await expect(page.getByLabel('Target banner')).toHaveValue(target);
  await page.getByLabel('Copies obtained').fill('1');
  await page.getByLabel('Encrypted tapes spent').fill('11');
  await page.getByLabel('Balance treatment').selectOption('deduct');
  await page.getByRole('button', { name: 'Save result' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Insufficient');
  await page.getByLabel('Encrypted tapes spent').fill('2');
  await page.getByLabel('Polychrome spent').fill('160');
  await page.getByRole('button', { name: 'Save result' }).click();
  await expect(page.getByTestId('forecast-total')).toHaveText('27');
  await page.reload();
  await expect(page.getByTestId('forecast-total')).toHaveText('27');
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await page.getByText('Recorded results (1)').click();
  await expect(page.getByRole('dialog')).toContainText('3 pulls spent');
  await chooseAccount(page, account);
  await page.getByLabel(/These are my current balances/).check();
  await page.getByRole('button', { name: 'Save account' }).click();
  await expect(page.getByTestId('forecast-total')).toHaveText('27');
});


test('direct savings retain exact currency balances and can return to a previous total after recorded spending', async ({ page }) => {
  const total = page.getByTestId('forecast-total');
  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Import account' }).click();
  await expect(dialog.getByRole('heading', { name: 'Current savings' })).toBeVisible();
  await expect(dialog.getByLabel('Account text file')).toBeHidden();
  await enterSavings(page, 161, 4, 159, 39);
  await expect(total).toHaveText('5');
  await expect(page.locator('.planner-screen .app-header')).toContainText('5 pulls available');
  await page.reload();
  await expect(total).toHaveText('5');

  await page.getByTestId('tile-' + target).getByRole('button').first().click();
  await page.getByRole('button', { name: 'Record result' }).click();
  await page.getByLabel('Copies obtained').fill('1');
  await page.getByLabel('Polychrome spent').fill('160');
  await page.getByLabel('Balance treatment').selectOption('deduct');
  await page.getByRole('button', { name: 'Save result' }).click();
  await expect(total).toHaveText('4');

  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await expect(dialog.getByLabel('Polychrome', { exact: true })).toHaveValue('1');
  await expect(dialog.getByLabel('Encrypted Master Tapes', { exact: true })).toHaveValue('4');
  await expect(dialog.getByLabel('Monochrome', { exact: true })).toHaveValue('159');
  await expect(dialog.getByLabel('Residual Signals', { exact: true })).toHaveValue('39');
  await dialog.getByLabel('Polychrome', { exact: true }).fill('161');
  await expect(dialog.getByText('5 limited pulls available', { exact: true })).toBeVisible();
  await expect(dialog.getByText('7 with all exchanges', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Save balance' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(total).toHaveText('5');
  await page.reload();
  await expect(total).toHaveText('5');
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await expect(dialog.getByText('Recorded results (1)', { exact: true })).toBeVisible();
});


test('local accounts stay isolated across signed-in, guest and public workspaces', async ({ page }) => {
  // Synthetic identities are intercepted locally. This check never queries a real showcase.
  let uid: string | null = '900000001';
  await page.route('**/api/me', route => route.fulfill({ json: { account: uid ? { uid, visibility: 'private' } : null } }));
  await page.route('**/api/inventory', route => route.fulfill({ json: { discs: [] } }));
  await page.route('**/api/showcase/*', route => route.fulfill({ json: { agents: [] } }));
  await page.route('**/api/shared/*', route => route.fulfill({ json: { discs: [] } }));
  await page.reload();
  await page.getByRole('button', { name: 'Import account' }).click();
  await enterSavings(page, 3200, 10, 800, 40);
  await expect(page.getByTestId('forecast-total')).toHaveText('30');

  for (uid of ['900000002', null]) {
    await page.reload();
    await expect(page.getByRole('button', { name: 'Import account' })).toBeEnabled();
    await expect(page.getByTestId('forecast-total')).toHaveText('0');
  }
  await page.goto('/?shared=900000001');
  await page.getByRole('tab', { name: 'Pull Planner' }).click();
  await expect(page.getByRole('heading', { name: 'Pull Planner', exact: true })).toBeVisible();
  await expect(page.getByTestId('forecast-total')).toHaveText('0');
  await expect(page.getByRole('button', { name: /^(Account|Import account)$/ })).toHaveCount(0);

  uid = '900000001';
  await page.goto('/');
  await expect(page.getByTestId('forecast-total')).toHaveText('30');
});

test('planner retains desktop typography and panel proportions after tab and theme switches', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const heading = page.getByRole('heading', { name: 'Pull Planner', exact: true });
  const header = page.locator('.planner-screen .app-header');
  await expect(heading).toHaveCSS('font-size', '30px');
  await expect(heading).toHaveCSS('font-weight', '650');
  await expect(heading).toHaveCSS('font-family', /Segoe UI/);
  await expect(header).toHaveCSS('height', '74px');
  await expect(header).toHaveCSS('padding-left', '26px');
  const cells = await page.locator('.planner-screen .workspace').evaluate(el => {
    const [timeline, forecast] = [...el.children].map(child => child.getBoundingClientRect());
    return { width: el.clientWidth, timeline: timeline.width, forecast: forecast.width, y: timeline.y - forecast.y };
  });
  expect(cells.timeline / cells.width).toBeCloseTo(0.59, 2);
  expect(cells.forecast / cells.width).toBeCloseTo(0.41, 2);
  expect(cells.y).toBe(0);

  await page.getByRole('button', { name: 'Import account' }).click();
  await enterSavings(page, 0, 73, 0, 0);
  await page.getByRole('tab', { name: 'Drive Disc Optimizer' }).click();
  await expect(heading).toBeHidden();
  await page.getByRole('tab', { name: 'Pull Planner' }).click();
  await expect(page.getByTestId('forecast-total')).toHaveText('73');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('.planner-screen')).toHaveCSS('background-color', 'rgb(23, 27, 33)');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(heading).toHaveCSS('font-size', '25px');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Residual Signals', { exact: true })).toBeVisible();
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});
