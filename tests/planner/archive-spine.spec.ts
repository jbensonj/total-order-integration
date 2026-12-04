import { expect, test, type Page } from '@playwright/test';

async function expectConnectedPreview(page: Page) {
  const preview = page.locator('.archive-preview');
  await expect(preview).toHaveAttribute('inert', '');
  await expect(preview.getByRole('button')).toHaveCount(0);
  await expect.poll(() => preview.evaluate(element => {
    const marker = element.querySelector('.phase-marker i')!;
    const dot = marker.getBoundingClientRect();
    const timeline = element.closest('.timeline-content')!;
    const spine = timeline.querySelector('.timeline-spine')!.getBoundingClientRect();
    const row = element.getBoundingClientRect();
    const line = getComputedStyle(marker, '::before');
    const centerY = dot.top + dot.height / 2;
    return Math.abs(dot.left + dot.width / 2 - (spine.left + spine.width / 2)) <= 1
      && centerY >= spine.top - 1 && centerY <= spine.bottom + 1
      && Math.abs(centerY - (row.top + row.height / 2)) <= 1
      && line.width === '1px' && parseFloat(line.height) >= row.height - 1
      && getComputedStyle(marker, '::after').width === '10px'
      && getComputedStyle(element.querySelector('.archive-preview-content')!).maskImage.includes('linear-gradient');
  })).toBe(true);
}

test('the faded phase dot and line stay connected at both archive disclosures', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-04T12:00:00Z'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  const account = page.getByRole('dialog', { name: 'Account' });
  const items = { 1001: [{ uid: '9100000000000000038', id: 1241, rarity: 4, gacha: 1, gachaType: 1001,
    timestamp: Date.UTC(2026, 10, 4, 12) }] };
  await account.getByLabel('Import rng.moe backup (.json)').setInputFiles({
    name: 'history.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ game: 'zzz', version: 1, data: { profiles: { 1: { id: 1, stores: { 0: { items } } } } } })),
  });
  await expect(account.getByText(/1 new pull added/)).toBeVisible();
  await account.getByRole('button', { name: 'Close', exact: true }).click();
  await expectConnectedPreview(page);
  await page.getByRole('button', { name: 'Show previous banners' }).click();
  await expectConnectedPreview(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectConnectedPreview(page);
  await page.getByRole('button', { name: 'Show other past banners' }).click();
  await expect(page.locator('.archive-preview')).toHaveCount(0);
  await expect(page.locator('.timeline-spine')).toBeVisible();
  await page.getByRole('button', { name: 'Hide previous banners' }).click();
  await expectConnectedPreview(page);
});
