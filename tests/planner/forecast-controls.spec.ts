import { expect, test } from '@playwright/test';

test('exchange choices recalculate forecasts and leave the saved currencies intact', async ({page}) => {
  await page.goto('/');
  const mono = page.getByRole('checkbox', {name:'Use Monochrome', exact:true});
  const signals = page.getByRole('checkbox', {name:'Use Residual Signals', exact:true});
  await expect(mono).toBeDisabled();
  await expect(signals).toBeDisabled();
  await page.getByRole('button', {name:'Account',exact:true}).click();
  const dialog = page.getByRole('dialog', {name:'Account',exact:true});
  await dialog.locator('summary').filter({hasText:'Current savings'}).click();
  for (const [label,amount] of [['Polychrome','159'],['Encrypted Master Tapes','4'],['Monochrome','1'],['Residual Signals','41']]) {
    await dialog.getByLabel(label, {exact:true}).fill(amount);
  }
  await dialog.getByRole('button', {name:'Save balance',exact:true}).click();
  await expect(page.getByTestId('forecast-total')).toHaveText('4');
  await dialog.getByRole('button', {name:'Close',exact:true}).click();
  const header = page.locator('.planner-screen .app-header');
  const total = page.getByTestId('forecast-total');
  await expect(mono).not.toBeChecked(); await expect(signals).not.toBeChecked();
  await expect(total).toHaveText('4');
  await mono.check(); await expect(total).toHaveText('5');
  await signals.check(); await expect(total).toHaveText('7');
  await expect(header).toContainText('7 pulls available');
  await mono.uncheck(); await expect(total).toHaveText('6');
  await signals.uncheck(); await expect(total).toHaveText('4');
  await header.getByRole('button', {name:'Account',exact:true}).click();
  await dialog.locator('summary').filter({hasText:'Current savings'}).click();
  await expect(dialog.getByLabel('Monochrome', {exact:true})).toHaveValue('1');
  await expect(dialog.getByLabel('Residual Signals', {exact:true})).toHaveValue('41');
});

test('expanding the chart keeps the current patch in view while earlier patches are scrollable', async ({page}) => {
  await page.setViewportSize({width:2300,height:1000});
  await page.clock.setFixedTime(new Date('2026-09-10T12:00:00Z'));
  await page.goto('/');
  const window = page.getByLabel('Forecast timeline', {exact:true});
  const current = window.locator('.patch-axis-label').filter({hasText:/^3\.2$/});
  const offset = () => current.evaluate(el => el.getBoundingClientRect().left - el.closest('.chart-scroll')!.getBoundingClientRect().left);
  await expect(current).toBeVisible();
  const before = await offset();
  await page.getByRole('button', {name:'Show previous banners',exact:true}).click();
  await expect.poll(() => window.evaluate(el => el.scrollLeft)).toBeGreaterThan(100);
  await expect.poll(async () => Math.abs(before - await offset())).toBeLessThan(30);
  await window.evaluate(el => { el.scrollLeft = 0; });
  const first = window.locator('.patch-axis-label').filter({hasText:/^1\.0$/});
  await expect(first).toBeInViewport();
  await page.getByRole('button', {name:'Forecast assumptions'}).click();
  await expect.poll(() => window.evaluate(el => el.scrollLeft)).toBe(0);
  await page.getByRole('button', {name:'Hide previous banners',exact:true}).click();
  await expect(first).toHaveCount(0);
  await expect.poll(() => window.evaluate(el => el.scrollLeft)).toBe(0);
});

test('announced and speculative reserves lower the plan immediately and restore it when released', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-12-03T12:00:00Z'));
  await page.goto('/');
  await page.getByRole('button', {name:'Account',exact:true}).click();
  const wallet = page.getByRole('dialog', {name:'Account',exact:true});
  await wallet.locator('summary').filter({hasText:'Current savings'}).click();
  await wallet.getByLabel('Encrypted Master Tapes', {exact:true}).fill('200');
  await wallet.getByRole('button', {name:'Save balance',exact:true}).click();
  const total = page.getByTestId('forecast-total');
  await expect(total).toHaveText('200');
  await wallet.getByRole('button', {name:'Close',exact:true}).click();
  const savings = page.locator('.saving-line');
  const baseline = await savings.getAttribute('d');
  const chart = page.getByRole('img', {name:/Projected pull balance by banner date/});
  const cecilia = page.getByRole('button', {name:/Cecilia Lorei.*reserve/i});
  const storyteller = page.getByRole('button', {name:/Storyteller.*reserve/i});
  await cecilia.click();
  await page.getByRole('spinbutton', {name:'Pulls to reserve for Cecilia Lorei'}).fill('70');
  await expect(total).toHaveText('130');
  await storyteller.click();
  await page.getByRole('spinbutton', {name:'Pulls to reserve for Storyteller'}).fill('30');
  await expect(total).toHaveText('100');
  await expect(chart).toHaveAccessibleName(/sets aside 100 pulls today/);
  await expect(chart.locator('circle title').filter({hasText:'Reserved for undated targets'}))
    .toHaveText('2026-12-03 · Reserved for undated targets · 100 pulls · 100 remaining');
  await expect(savings).toHaveAttribute('d', baseline!);
  await expect(page.locator('.saved-pulls')).toHaveText('200 pulls available');
  await page.getByRole('button', {name:'Forecast assumptions'}).click();
  await expect(page.getByRole('note')).toContainText('100 pulls set aside today');
  await page.getByRole('spinbutton', {name:'Pulls to reserve for Storyteller'}).fill('0');
  await cecilia.click();
  await page.getByRole('spinbutton', {name:'Pulls to reserve for Cecilia Lorei'}).fill('0');
  await expect(total).toHaveText('200');
  await expect(savings).toHaveAttribute('d', baseline!);
  await expect(chart.locator('circle title').filter({hasText:'Reserved for undated targets'})).toHaveCount(0);
});
