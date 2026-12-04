import { expect, test, type Locator, type Page } from '@playwright/test';

const player = '900000001';
const otherPlayer = '900000002';
const signalLink = 'https://public-operation-common-sg.hoyoverse.com/common/gacha_record/api/getGachaLogV3?authkey_ver=1&sign_type=2&authkey=test-only&lang=en&game_biz=nap_global';
const firstPull = '9000000000000000001';
const secondPull = '9000000000000000002';

function backupProfile(id: number, bindUid: string | null, pullId: string, item: number) {
  return { id, bindUid, stores: { 0: { items: { 2001: [{
    uid: pullId, id: item, gachaType: 2001, gacha: 200101, rarity: 3, timestamp: 1750000000000, manual: false,
  }] } } } };
}

function uploadBackup(dialog: Locator, profiles: ReturnType<typeof backupProfile>[]) {
  const entries = Object.fromEntries(profiles.map(profile => [profile.id, profile]));
  return dialog.getByLabel('Import rng.moe backup (.json)', { exact: true }).setInputFiles({
    name: 'tracker.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, game: 'zzz', data: { profiles: entries } })),
  });
}

test('choosing a single backup persists on selection and a bad file leaves the saved pulls accessible', async ({ page }) => {
  await page.goto('/');
  let dialog = await openAccount(page);
  await uploadBackup(dialog, [backupProfile(1, null, firstPull, 1011)]);
  await expect(dialog.getByText(/1 new pull added/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await page.reload();
  await expect(page.locator('.app-header')).toContainText('1 past pull');
  dialog = await openAccount(page);
  await expect(dialog.getByText('Saved pull history (1)', { exact: true })).toBeVisible();
  await dialog.getByLabel('Import rng.moe backup (.json)', { exact: true }).setInputFiles({
    name:'broken.json', mimeType:'application/json', buffer:Buffer.from('not a JSON backup'),
  });
  await expect(dialog.getByRole('alert')).toContainText('not valid JSON');
  await expect(await savedRows(dialog)).toHaveCount(1);
});

function signalRow(id: string, item: string, name: string, uid: string) {
  return { id, uid, item_id: item, name, rank_type: '3', gacha_type: '2', gacha_id: '200101',
    timestampMs: 1750000000000, time: '2025-06-15 15:06:40' };
}

async function openAccount(page: Page) {
  await page.getByRole('button', { name:'Account', exact:true }).click();
  return page.getByRole('dialog');
}

async function savedRows(dialog: Locator) {
  const section = dialog.locator('details').filter({ has: dialog.page().locator('summary', { hasText: /^Saved pull history/i }) });
  const summary = section.locator('summary').first();
  await expect(summary).toBeVisible();
  if (await section.getAttribute('open') === null) await summary.click();
  return section.locator('tbody tr');
}

async function retrieve(dialog: Locator) {
  const link = dialog.getByLabel('Signal history link', { exact: true });
  if (!await link.isVisible()) await dialog.getByText('Use history link', {exact:true}).click();
  await expect(link).toHaveAttribute('type', 'password');
  await link.fill(signalLink);
  await dialog.getByRole('button', { name: 'Retrieve pulls' }).click();
}

test('unbound backup and live history merge the same pull once and leave the forecast balance intact', async ({ page }) => {
  const duplicate = signalRow(firstPull, '1011', 'Anby', player);
  const newPull = signalRow(secondPull, '1031', 'Nicole', player);
  await page.route('**/api/pull-history', route => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON().url).toBe(signalLink);
    return route.fulfill({ json: { uid: player, records: [newPull, duplicate] } });
  });
  await page.goto('/');
  const wallet = await openAccount(page);
  await wallet.locator('summary').filter({hasText:'Current savings'}).click();
  await wallet.getByLabel('Polychrome', { exact: true }).fill('1600');
  await wallet.getByLabel('Encrypted Master Tapes', { exact: true }).fill('5');
  await wallet.getByLabel('Monochrome', { exact: true }).fill('0');
  await wallet.getByLabel('Residual Signals', { exact: true }).fill('0');
  await wallet.getByRole('button', { name: 'Save balance', exact: true }).click();
  const total = page.getByTestId('forecast-total');
  await expect(total).toHaveText('15');
  await wallet.getByRole('button', { name:'Close', exact:true }).click();
  const dialog = await openAccount(page);
  const unbound = backupProfile(1, null, firstPull, 1011);
  await uploadBackup(dialog, [unbound]);
  await expect(dialog.getByText(/1 new pull added/)).toBeVisible();
  await expect(dialog.getByLabel('Import rng.moe backup (.json)', { exact: true })).toHaveValue(/tracker\.json$/);
  await expect(dialog.getByRole('button', { name: 'Save pull history' })).toHaveCount(0);
  await expect(dialog.getByRole('combobox', { name: 'Backup profile', exact: true })).toHaveCount(0);
  const list = dialog.locator('details').filter({has:page.locator('summary', {hasText:'Saved pull history'})});
  await expect(list).not.toHaveAttribute('open', '');
  await expect(await savedRows(dialog)).toHaveCount(1);
  await expect(dialog).toContainText('No UID in backup');
  await uploadBackup(dialog, [unbound]);
  await expect(dialog.getByText(/Already up to date/)).toBeVisible();
  await expect(list).not.toHaveAttribute('open', '');
  await expect(await savedRows(dialog)).toHaveCount(1);
  await retrieve(dialog);
  await dialog.getByRole('button', { name: 'Save pull history' }).click();
  await expect(dialog.getByText(/1 new pull added/)).toBeVisible();
  const rows = await savedRows(dialog);
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: 'Anby' })).toHaveCount(1);
  await expect(rows.filter({ hasText: 'Nicole' })).toHaveCount(1);
  await expect(dialog.getByLabel('Signal history link', { exact: true })).toHaveValue('');
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(total).toHaveText('15');
  await expect(page.locator('.app-header')).toContainText('2 past pulls');
  await page.reload();
  await expect(total).toHaveText('15');
  await expect(page.locator('.app-header')).toContainText('2 past pulls');
  const restored = await savedRows(await openAccount(page));
  await expect(restored).toHaveCount(2);
  await expect(restored.filter({ hasText: 'Nicole' })).toHaveCount(1);
});

test('signed-in imports respect UID and backup profile selection and keep history private to its workspace', async ({ page }) => {
  let signedIn: string | null = player;
  await page.route('**/api/me', route => route.fulfill({ json: {
    account: signedIn ? { uid: signedIn, visibility: 'private' } : null,
  } }));
  await page.route('**/api/inventory', route => route.fulfill({ json: { discs: [] } }));
  await page.route('**/api/showcase/*', route => route.fulfill({ json: { agents: [] } }));
  await page.route('**/api/shared/*', route => route.fulfill({ json: { discs: [] } }));
  await page.route('**/api/pull-history', route => route.fulfill({ json: {
    uid: otherPlayer, records: [signalRow(secondPull, '1031', 'Nicole', otherPlayer)],
  } }));
  await page.goto('/');
  const dialog = await openAccount(page);
  const profiles = [backupProfile(1, player, firstPull, 1011), backupProfile(2, otherPlayer, secondPull, 1031)];
  await uploadBackup(dialog, profiles);
  const profile = dialog.getByRole('combobox', { name: 'Backup profile', exact: true });
  await expect(profile).toBeVisible();
  await profile.selectOption({ label: await profile.locator('option', { hasText: otherPlayer }).innerText() });
  await expect(dialog.getByRole('alert')).toContainText(/different.*UID/i);
  await expect(dialog.getByRole('button', { name: 'Save pull history' })).toBeDisabled();
  await profile.selectOption({ label: await profile.locator('option', { hasText: player }).innerText() });
  await dialog.getByRole('button', { name: 'Save pull history' }).click();
  await expect(await savedRows(dialog)).toHaveCount(1);
  await retrieve(dialog);
  await expect(dialog.getByRole('alert')).toContainText(/different.*UID/i);
  await expect(dialog.getByRole('button', { name: 'Save pull history' })).toHaveCount(0);
  await expect(await savedRows(dialog)).toHaveCount(1);
  for (signedIn of [otherPlayer, null]) {
    await page.reload();
    const other = await openAccount(page);
    await uploadBackup(other, [profiles[1]]);
    await expect(other.getByText(/1 new pull added/)).toBeVisible();
    await expect(await savedRows(other)).toHaveCount(1);
    await expect(other.getByRole('combobox', { name: 'Saved profile', exact: true })).toHaveCount(0);
    await expect(other).not.toContainText(player);
  }
  await page.goto('/?shared=' + player);
  await page.getByRole('tab', { name: 'Pull Planner' }).click();
  await expect(page.getByRole('heading', { name: 'Pull Planner', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name:'Account', exact:true })).toHaveCount(0);
  signedIn = player;
  await page.goto('/');
  await expect(await savedRows(await openAccount(page))).toHaveCount(1);
});
