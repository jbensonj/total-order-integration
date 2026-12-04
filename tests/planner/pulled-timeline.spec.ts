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
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('summary').filter({hasText:'Current savings'}).click();
  await dialog.getByLabel('Polychrome', { exact: true }).fill('1600');
  await dialog.getByLabel('Encrypted Master Tapes', { exact: true }).fill('2');
  await dialog.getByRole('button', { name: 'Save balance' }).click();
  await dialog.getByRole('button', { name:'Close', exact:true }).click();
  await expect(page.getByTestId('forecast-total')).toHaveText('12');

  await page.getByRole('button', { name: 'Account', exact: true }).click();
  const upload = dialog.getByLabel('Import rng.moe backup (.json)', { exact: true });
  await upload.setInputFiles(fixture);
  await expect(dialog.getByText(/4 new pulls added/)).toBeVisible();
  await upload.setInputFiles(fixture);
  await expect(dialog.getByText(/Already up to date/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();

  const archive = page.locator('#previous-banners');
  async function expectMatchedTiles() {
    await page.getByRole('button', { name: 'Show previous banners' }).click();
    const original = archive.getByTestId('tile-1.1-phase-1:character:SL_3');
    const rerun = archive.getByTestId('tile-1.5-phase-2:character:SL_3');
    await expect(original.locator('.tile-status')).toHaveText('2 copies');
    await expect(archive.getByTestId('tile-1.1-phase-1:engine:14125').locator('.tile-status')).toHaveText('1 copy');
    await original.getByRole('button').click();
    await expect(original).toContainText('2 copies recorded on this banner');
    await expect(archive.getByTestId('tile-1.1-phase-2:character:SL_4')).toBeVisible();
    await expect(archive.getByTestId('tile-1.1-phase-2:engine:14126')).toBeVisible();
    await expect(rerun).toHaveCount(0);
    const unowned = archive.getByTestId('tile-1.0-ellen');
    await expect(unowned).toHaveCount(0);
    await archive.getByRole('button', { name:'Show other past banners' }).click();
    await expect(rerun.locator('.tile-status')).toBeEmpty();
    await expect(rerun).toHaveAttribute('data-selected', 'false');
    await rerun.getByRole('button').click();
    await expect(rerun).toContainText('No copy recorded on this banner');
    await expect(rerun.getByRole('spinbutton')).toHaveCount(0);
    await expect(rerun).not.toContainText('copies in pull history');
    await expect(unowned).toBeVisible();
    await archive.getByRole('button', { name:'Hide other past banners' }).click();
    await expect(unowned).toHaveCount(0);
    await expect(page.locator('.app-header')).toContainText('4 past pulls');
    await expect(page.getByTestId('forecast-total')).toHaveText('12');
  }
  await expectMatchedTiles();
  await page.reload();
  await expectMatchedTiles();
});

test('a rerun gain appears only on that run, while a later Stable pull reveals its own patch', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-04T12:00:00Z'));
  await page.goto('/');
  await page.getByRole('button', {name:'Account', exact:true}).click();
  const dialog = page.getByRole('dialog');
  const record = {uid:'9100000000000000047', id:1241, gachaType:1001, gacha:1, rarity:4, timestamp:Date.UTC(2026,10,4,12)};
  const featured = {...record, uid:'9100000000000000048', gachaType:2001, timestamp:Date.UTC(2025,3,9,12)};
  await dialog.getByLabel('Import rng.moe backup (.json)').setInputFiles({
    name:'stable.json', mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify({game:'zzz',version:1,data:{profiles:{
      1:{id:1,stores:{0:{items:{1001:[record],2001:[featured]}}}},
    }}})),
  });
  await expect(dialog.getByText(/2 new pulls added/)).toBeVisible();
  await dialog.getByRole('button', {name:'Close', exact:true}).click();
  const outer = page.getByRole('button', {name:'Show previous banners', exact:true});
  await outer.click();
  const archive = page.locator('#previous-banners');
  const headings = archive.getByRole('heading', {level:2});
  await expect(headings).toHaveText(['Patch 1.6','Patch 3.3']);
  await expect(archive.getByRole('region', {name:'Patch 3.3',exact:true}).getByRole('article')).toHaveCount(8);
  const rerun = archive.getByTestId('tile-1.6-phase-2:zhu-yuan');
  await expect(rerun.locator('.tile-status')).toHaveText('1 copy');
  await rerun.getByRole('button').click();
  await expect(rerun).toContainText('1 copy recorded on this banner');
  await expect(rerun.getByRole('spinbutton')).toHaveCount(0);
  const debut = archive.getByTestId('tile-1.0-zhu-yuan');
  await expect(debut).toHaveCount(0);

  const other = archive.getByRole('button', {name:'Show other past banners', exact:true});
  await other.focus();
  await other.press('Enter');
  await expect(debut.locator('.tile-status')).toBeEmpty();
  await expect(debut).toHaveAttribute('data-selected', 'false');
  await debut.getByRole('button').click();
  await expect(debut).toContainText('No copy recorded on this banner');
  await expect(debut.getByRole('spinbutton')).toHaveCount(0);
  await expect(debut).not.toContainText('Stable Channel');
  await expect(archive.getByRole('button', {name:'Timeweaver',exact:true})).toHaveCount(2);
  await archive.getByRole('button', {name:'Hide other past banners',exact:true}).click();
  await expect(headings).toHaveText(['Patch 1.6','Patch 3.3']);
  await expect(debut).toHaveCount(0);
  await expect(rerun.locator('.tile-status')).toHaveText('1 copy');
});

test('switching saved profiles switches whole patches and remembers the choice', async ({ page }) => {
  function profile(id: number, item: number, channel: number, timestamp: number) {
    return { id, bindUid: null, stores: { 0: { items: { [channel]: [{
      uid: String(9_000_100_000_000_000_000n + BigInt(id)), id: item, timestamp,
      gachaType: channel, gacha: 1, rarity: 4, manual: false,
    }] } } } };
  }
  const fixture = { version: 1, game: 'zzz', data: { profiles: {
    1: profile(1, 1251, 2001, Date.UTC(2024, 7, 22, 12)), 2: profile(2, 14125, 3001, Date.UTC(2025, 1, 17, 12)),
  } } };
  await page.goto('/');
  await page.getByRole('button', { name: 'Account', exact: true }).click();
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
  const engine = page.getByTestId('tile-1.5-phase-2:engine:14125');
  await expect(engine.locator('.tile-status')).toHaveText('1 copy');
  await expect(agent).toHaveCount(0);

  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await dialog.locator('summary').filter({ hasText: 'Saved pull history' }).click();
  const select = dialog.getByRole('combobox', { name: 'Saved profile', exact: true });
  await select.selectOption({ label: await select.locator('option').filter({ hasText: 'Backup profile 1' }).innerText() });
  await expect(dialog.locator('tbody')).toContainText('Qingyi');
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(agent.locator('.tile-status')).toHaveText('1 copy');
  await expect(engine).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Show previous banners' }).click();
  await expect(agent.locator('.tile-status')).toHaveText('1 copy');
  await expect(engine).toHaveCount(0);
});

const showcasePlayer = '99990211';
const showcased = [{id:1611, owner:'Claret Flint', mindscape:'M1', w_engine_id:14161,
  w_engine:'Crimson Thirst', refinement:'R2'}];

test('a signed-in showcase sets the current agent and engine target floors for both stepper and typed edits', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-09-10T12:00:00Z'));
  await page.route('**/api/me', route => route.fulfill({json:{account:{uid:showcasePlayer, visibility:'private'}}}));
  await page.route('**/api/inventory', route => route.fulfill({json:{discs:[]}}));
  await page.route('**/api/showcase/' + showcasePlayer, route => route.fulfill({json:{uid:showcasePlayer, agents:showcased}}));
  await page.goto('/');
  for (const [id, name, evidence] of [
    ['3.2-phase-1:character:SL_39', 'Claret Flint', 'Showcase M1'],
    ['3.2-phase-1:engine:14161', 'Crimson Thirst', 'highest R2'],
  ]) {
    const tile = page.getByTestId('tile-' + id);
    await expect(tile.locator('.tile-status')).toHaveText('2 copies');
    await tile.getByRole('button', {name:name + ', 2 copies', exact:true}).click();
    await expect(tile).toContainText(evidence);
    await expect(tile).not.toContainText('recorded on this banner');
    const minus = tile.getByRole('button', {name:'Decrease ' + name + ' copies'});
    const plus = tile.getByRole('button', {name:'Increase ' + name + ' copies'});
    const input = tile.getByRole('spinbutton', {name:name + ' copy count'});
    await expect(minus).toBeDisabled();
    await plus.click();
    await expect(input).toHaveValue('3');
    await minus.click();
    await expect(input).toHaveValue('2');
    await expect(minus).toBeDisabled();
    await input.fill('4');
    await input.press('Enter');
    await expect(tile.locator('.tile-status')).toHaveText('4 copies');
    await input.fill('0');
    await input.press('Enter');
    await expect(input).toHaveValue('2');
    await expect(minus).toBeDisabled();
  }
});

test('a guest showcase stops contributing ownership when a backup for another UID becomes active', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-09-10T12:00:00Z'));
  await page.route('**/api/me', route => route.fulfill({json:{account:null}}));
  await page.route('**/api/showcase/' + showcasePlayer, route => route.fulfill({json:{uid:showcasePlayer, agents:showcased}}));
  await page.goto('/');
  await page.getByRole('tab', {name:'Drive Disc Optimizer'}).click();
  await page.getByRole('button', {name:'Account', exact:true}).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('ZZZ UID').fill(showcasePlayer);
  await dialog.getByRole('button', {name:'Load agents'}).click();
  await expect(dialog.getByText(/1 visible showcase agent/)).toBeVisible();
  await dialog.getByRole('button', {name:'Close',exact:true}).click();
  await page.getByRole('tab', {name:'Pull Planner'}).click();
  const claret = page.getByTestId('tile-3.2-phase-1:character:SL_39');
  const crimson = page.getByTestId('tile-3.2-phase-1:engine:14161');
  await expect(claret.locator('.tile-status')).toHaveText('2 copies');
  await expect(crimson.locator('.tile-status')).toHaveText('2 copies');

  const backup = {game:'zzz', version:1, data:{profiles:{1:{id:1, bindUid:'99990212', stores:{0:{items:{
    2001:[{uid:'9100000000000000001', id:1611, timestamp:Date.UTC(2026, 8, 9, 2), rarity:4, gacha:1, gachaType:2001}],
  }}}}}}};
  await page.getByRole('button', {name:'Account', exact:true}).click();
  await dialog.getByLabel('Import rng.moe backup (.json)', {exact:true}).setInputFiles({
    name:'different-player.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(backup)),
  });
  await expect(dialog.getByText(/1 new pull added/)).toBeVisible();
  await dialog.getByRole('button', {name:'Close', exact:true}).click();
  await expect(claret.locator('.tile-status')).toHaveText('1 copy');
  await expect(crimson.locator('.tile-status')).toHaveText('+ Add');
  await claret.getByRole('button').click();
  await expect(claret).toContainText('1 copy recorded on this banner');
  await expect(claret).not.toContainText('Showcase M1');
});
