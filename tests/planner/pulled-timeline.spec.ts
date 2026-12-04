import { expect, test } from '@playwright/test';

test('saved history marks the matching agent and W-Engine appearances without spending the wallet', async ({ page }) => {
  const timestamp = Date.UTC(2024, 7, 22, 12);
  function pull(n: number, item: number, rarity: number, channel: number) {
    return { uid: String(9_000_000_000_000_000_000n + BigInt(n)), id: item, timestamp,
      rarity, gacha: channel * 1000 + 1, gachaType: channel, manual: false };
  }
  const items = {
    2001: [pull(1, 1251, 4, 2001), pull(2, 1251, 4, 2001), pull(3, 1011, 3, 2001)],
    3001: [pull(4, 14125, 4, 3001)],
  };
  const fixture = { name: 'signal-backup.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ game: 'zzz', version: 1, data: { profiles: { 1: {
      id: 1, bindUid: null, stores: { 0: { items } },
    } } } })) };

  await page.clock.setFixedTime(new Date('2026-09-10T12:00:00Z'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Import account', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Polychrome', { exact: true }).fill('1600');
  await dialog.getByLabel('Encrypted Master Tapes', { exact: true }).fill('2');
  await dialog.getByRole('button', { name: 'Save balance' }).click();
  await expect(page.getByTestId('forecast-total')).toHaveText('12');

  await page.getByRole('button', { name: 'Account', exact: true }).click();
  const upload = dialog.getByLabel('Import rng.moe backup (.json)', { exact: true });
  await upload.setInputFiles(fixture);
  await expect(dialog.getByRole('status')).toContainText('4 new pulls added');
  await upload.setInputFiles(fixture);
  await expect(dialog.getByRole('status')).toContainText('Already up to date');
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();

  const archive = page.locator('#previous-banners');
  async function expectMatchedTiles() {
    await page.getByRole('button', { name: 'Show previous banners' }).click();
    await expect(archive.getByTestId('tile-1.1-phase-1:character:SL_3')).toContainText('Pulled ×2');
    await expect(archive.getByTestId('tile-1.1-phase-1:engine:14125')).toContainText('Pulled ×1');
    await expect(archive.getByTestId('tile-1.5-phase-2:character:SL_3')).not.toContainText('Pulled');
    await expect(archive.locator('.tile-pulled')).toHaveCount(2);
    await expect(page.getByText('Pulled agents and W-Engines', { exact: true })).toHaveCount(0);
    await expect(page.locator('.app-header')).toContainText('4 past pulls');
    await expect(page.getByTestId('forecast-total')).toHaveText('12');
  }
  await expectMatchedTiles();
  await page.reload();
  await expectMatchedTiles();
});

test('switching saved profiles limits timeline counts to that archive and remembers the choice', async ({ page }) => {
  function profile(id: number, item: number, channel: number) {
    return { id, bindUid: null, stores: { 0: { items: { [channel]: [{
      uid: String(9_000_100_000_000_000_000n + BigInt(id)), id: item, timestamp: Date.UTC(2024, 7, 22, 12),
      gachaType: channel, gacha: 1, rarity: 4, manual: false,
    }] } } } };
  }
  const fixture = { version: 1, game: 'zzz', data: { profiles: {
    1: profile(1, 1251, 2001), 2: profile(2, 14125, 3001),
  } } };
  await page.goto('/');
  await page.getByRole('button', { name: 'Import account', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Import rng.moe backup (.json)', { exact: true }).setInputFiles({
    name: 'profiles.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixture)),
  });
  const save = dialog.getByRole('button', { name: 'Save pull history' });
  await save.click();
  await expect(dialog.locator('.history-preview')).toContainText('Backup profile 2');
  await save.click();
  await expect(save).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Show previous banners' }).click();
  const agent = page.getByTestId('tile-1.1-phase-1:character:SL_3');
  const engine = page.getByTestId('tile-1.1-phase-1:engine:14125');
  await expect(engine).toContainText('Pulled ×1');
  await expect(agent).not.toContainText('Pulled');

  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await dialog.locator('summary').filter({ hasText: 'Saved pull history' }).click();
  const select = dialog.getByRole('combobox', { name: 'Saved profile', exact: true });
  await select.selectOption({ label: await select.locator('option').filter({ hasText: 'Backup profile 1' }).innerText() });
  await expect(dialog.locator('tbody')).toContainText('Qingyi');
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(agent).toContainText('Pulled ×1');
  await expect(engine).not.toContainText('Pulled');
  await page.reload();
  await page.getByRole('button', { name: 'Show previous banners' }).click();
  await expect(agent).toContainText('Pulled ×1');
  await expect(engine).not.toContainText('Pulled');
});
