import {test, expect} from '@playwright/test';
import {exampleInventory} from './optimizer/fixture.mjs';

async function openPrivacy(privacy) {
  const summary = privacy.getByText('Sign-in and privacy', {exact:true});
  if (!await summary.evaluate(element => element.closest('details').open)) await summary.click();
}

test('the shared Account dialog supports showcase lookup, UID claiming, private uploads and returning sign-in', async ({page, browser}) => {
  const uid = '99990101';
  const passphrase = 'fictional browser passphrase';
  await page.goto('/');
  const planner = page.getByRole('tab', {name:'Pull Planner'});
  const optimizer = page.getByRole('tab', {name:'Drive Disc Optimizer'});
  await planner.focus();
  await page.keyboard.press('ArrowRight');
  await expect(optimizer).toBeFocused();
  await expect(optimizer).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', {name:'Pull Planner',exact:true})).toBeHidden();
  await page.getByRole('button', {name:'Switch to dark theme'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  const accountButton = page.getByRole('button', {name:'Account',exact:true});
  const dialog = page.getByRole('dialog', {name:'Account',exact:true});
  const showcase = dialog.getByRole('region', {name:'Showcase',exact:true});
  const privacy = dialog.getByRole('region', {name:'Sign-in and privacy',exact:true});
  const uidInput = showcase.getByRole('textbox', {name:'ZZZ UID'});
  const visibility = privacy.getByLabel('Disc inventory visibility');
  await accountButton.click();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(privacy.getByRole('button', {name:'Claim UID'})).toBeHidden();
  await uidInput.fill(uid);
  await showcase.getByRole('button', {name:'Load agents'}).click();
  await expect(showcase.getByRole('status')).toContainText('1 visible showcase agent');
  await openPrivacy(privacy);
  await privacy.getByRole('button', {name:'Claim UID'}).click();
  await expect(privacy.locator('.toi-code')).toHaveText(/^TOI-[A-F0-9]{20}$/);
  await privacy.getByLabel('Passphrase').fill(passphrase);
  await privacy.getByRole('button', {name:'Verify signature'}).click();
  await expect.poll(async () => (await (await page.request.get('/api/me')).json()).account?.uid).toBe(uid);
  await expect(visibility).toBeAttached();
  await openPrivacy(privacy);
  await expect(visibility).toBeVisible();
  await expect(visibility).toHaveValue('private');
  const file = dialog.getByLabel('Scanner.Next inventory file');
  await file.setInputFiles({name:'discs.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exampleInventory))});
  await expect.poll(async () => (await (await page.request.get('/api/inventory')).json()).discs?.length).toBe(exampleInventory.discs.length);
  await dialog.getByRole('button', {name:'Close',exact:true}).click();
  await page.reload();
  await accountButton.click();
  await expect(uidInput).toHaveValue(uid);
  await expect(privacy.locator('summary')).toContainText('Signed in');
  await openPrivacy(privacy);
  await expect(visibility).toHaveValue('private');

  const visitor = await browser.newContext({baseURL:new URL(page.url()).origin});
  try {
    const sharedPath = '/api/shared/' + uid;
    expect((await visitor.request.get(sharedPath)).status()).toBe(404);
    expect((await visitor.request.get('/api/inventory')).status()).toBe(401);
    await visibility.selectOption('public');
    await expect(privacy.getByRole('link', {name:'View public inventory'})).toBeVisible();
    expect((await (await visitor.request.get(sharedPath)).json()).discs.length).toBe(exampleInventory.discs.length);
    const shared = await visitor.newPage();
    await shared.goto('/?shared=' + uid);
    await expect(shared.getByText('Public inventory · read only', {exact:false})).toBeVisible();
    await expect(shared.getByRole('button', {name:'Account',exact:true})).toHaveCount(0);
    await visibility.selectOption('private');
    await expect.poll(async () => (await visitor.request.get(sharedPath)).status()).toBe(404);
    await shared.reload();
    await expect(shared.getByText(/Shared inventory unavailable/)).toBeVisible();
    await privacy.getByRole('button', {name:'Sign out'}).click();
    await expect(dialog).toBeHidden();
    expect((await page.request.get('/api/inventory')).status()).toBe(401);
    await accountButton.click();
    await openPrivacy(privacy);
    await uidInput.fill(uid);
    await privacy.getByRole('button', {name:'Sign in',exact:true}).click();
    await privacy.getByLabel('Passphrase').fill(passphrase);
    await privacy.getByRole('button', {name:'Sign in',exact:true}).click();
    await expect.poll(async () => (await (await page.request.get('/api/me')).json()).account?.uid).toBe(uid);
    await expect(visibility).toBeAttached();
    await openPrivacy(privacy);
    await expect(visibility).toHaveValue('private');
    expect((await (await page.request.get('/api/inventory')).json()).discs.length).toBe(exampleInventory.discs.length);
  } finally {
    await visitor.close();
  }
});
