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

test('announced and speculative copy targets reserve the budget per copy at Now', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-12-04T12:00:00Z'));
  await page.goto('/');
  await page.getByRole('button', {name:'Account',exact:true}).click();
  const wallet = page.getByRole('dialog', {name:'Account',exact:true});
  await wallet.locator('summary').filter({hasText:'Current savings'}).click();
  await wallet.getByLabel('Encrypted Master Tapes', {exact:true}).fill('400');
  await wallet.getByRole('button', {name:'Save balance',exact:true}).click();
  const total = page.getByTestId('forecast-total');
  await expect(total).toHaveText('400');
  await wallet.getByRole('button', {name:'Close',exact:true}).click();
  const savings = page.locator('.saving-line');
  const baseline = await savings.getAttribute('d');
  const chart = page.getByRole('img', {name:/Projected pull balance by banner date/});
  await page.getByRole('button', {name:'Cecilia Lorei, + Add', exact:true}).click();
  await expect(page.getByRole('spinbutton', {name:'Cecilia Lorei copy count'})).toHaveValue('1');
  await expect(total).toHaveText('300');
  await page.getByRole('button', {name:'Storyteller, + Add', exact:true}).click();
  await expect(total).toHaveText('200');
  await page.getByRole('button', {name:'Increase Storyteller copies'}).click();
  await expect(page.getByRole('spinbutton', {name:'Storyteller copy count'})).toHaveValue('2');
  await expect(total).toHaveText('100');
  await expect(chart).toHaveAccessibleName(/sets aside 300 pulls today/);
  const reservePoint = chart.locator('circle title').filter({hasText:'Reserved for undated targets'});
  await expect(reservePoint).toHaveText('2026-12-04 · Reserved for undated targets · 300 pulls · 100 remaining');
  await expect(savings).toHaveAttribute('d', baseline!);
  await expect(page.locator('.saved-pulls')).toHaveText('400 pulls available');
  await page.getByRole('button', {name:'Forecast assumptions'}).click();
  await expect(page.getByRole('note')).toContainText('300 pulls set aside today');
  await page.getByRole('button', {name:'Decrease Storyteller copies'}).click();
  await expect(total).toHaveText('200');
  await page.getByRole('button', {name:'Clear Storyteller copies'}).click();
  await expect(total).toHaveText('300');
  await page.getByRole('button', {name:'Cecilia Lorei, 1 copy', exact:true}).click();
  await page.getByRole('button', {name:'Clear Cecilia Lorei copies'}).click();
  await expect(total).toHaveText('400');
  await expect(savings).toHaveAttribute('d', baseline!);
  await expect(reservePoint).toHaveCount(0);
});

test('shared phase markers keep independent banner closing dates and undated agents in the right groups', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-12-04T12:00:00Z'));
  await page.goto('/');
  const phase1 = page.getByRole('region', {name:'Patch 3.4 Phase 1', exact:true});
  const phase2 = page.getByRole('region', {name:'Patch 3.4 Phase 2', exact:true});
  await expect(phase1).toHaveCount(1);
  await expect(phase1.locator('.phase-marker')).toHaveCount(1);
  await expect(phase1.getByRole('button', {name:/^Sunbringer,/})).toBeVisible();
  await expect(phase1.getByRole('button', {name:/^Robin,/})).toBeVisible();
  await expect(phase2).toHaveCount(1);
  await expect(phase2.locator('.phase-marker')).toHaveCount(1);
  await expect(phase2.locator('.phase-dates time')).toHaveText('2027-01-01');
  for (const [agent, engine, end] of [
    ['Alice Thymefield', 'Practiced Perfection', '2027-01-12'],
    ['Kafka', 'Requiem Araneae', '2027-01-21'],
  ]) {
    const offer = phase2.locator('.phase-offer').filter({has: page.getByRole('button', {name:agent + ', + Add', exact:true})});
    await expect(offer.getByRole('button', {name:engine + ', + Add', exact:true})).toBeVisible();
    await expect(offer.locator('.offer-end time')).toHaveAttribute('datetime', end);
    await expect(offer.locator('.offer-end')).toHaveText('Ends ' + end);
  }

  const expectedPatch = page.getByRole('region', {name:'Patch 3.5', exact:true});
  await expect(expectedPatch.getByRole('button', {name:/^Cecilia Lorei,/})).toBeVisible();
  await expect(expectedPatch.getByRole('button', {name:/^Hugie Hermond,/})).toBeVisible();
  await expect(expectedPatch.locator('time')).toHaveCount(0);
  await expect(expectedPatch).not.toContainText(/20\d\d-\d\d-\d\d/);
  const speculative = page.getByRole('region', {name:'Speculative characters', exact:true});
  await expect(speculative.getByRole('button', {name:/^Storyteller,/})).toBeVisible();
  await expect(speculative.locator('.patch, .phase-marker')).toHaveCount(0);
  await expect(expectedPatch.getByRole('button', {name:/^Storyteller,/})).toHaveCount(0);
});
