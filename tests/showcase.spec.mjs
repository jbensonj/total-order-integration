import {test,expect} from '@playwright/test';
import {exampleInventory} from '../src/optimizer/example.mjs';

test('keyboard navigation, theme, claim, private storage, publication, revocation and returning sign-in',async({page,browser})=>{
  await page.goto('/');
  const planner=page.getByRole('tab',{name:'Pull Planner'}), optimizer=page.getByRole('tab',{name:'Drive Disc Optimizer'});
  await planner.focus();await page.keyboard.press('ArrowRight');
  await expect(optimizer).toBeFocused();await expect(optimizer).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('heading',{name:'Pull Planner',exact:true})).toBeHidden();
  await page.getByRole('button',{name:'Switch to dark theme'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.getByRole('button',{name:'Showcase',exact:true}).click();
  let dialog=page.getByRole('dialog');
  await dialog.getByLabel('ZZZ UID').fill('99990101');
  await dialog.getByRole('button',{name:'Claim UID'}).click();
  await dialog.getByRole('button',{name:'Get verification code'}).click();
  await expect(dialog.locator('.toi-code')).toHaveText(/^TOI-[A-F0-9]{20}$/);
  await dialog.getByLabel('Passphrase').fill('fictional browser passphrase');
  await dialog.getByRole('button',{name:'Verify signature'}).click();
  await expect(dialog.getByLabel('Upload visibility')).toHaveValue('private');
  await dialog.getByRole('button',{name:'Close showcase'}).click();
  const file=page.locator('.opt-page input[type=file]');
  await file.setInputFiles({name:'discs.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exampleInventory))});
  await expect.poll(async()=>(await (await page.request.get('/api/inventory')).json()).discs?.length).toBe(exampleInventory.discs.length);
  const visitor=await browser.newContext({baseURL:'http://127.0.0.1:8721'});
  try{
    await expect.poll(async()=>(await visitor.request.get('/api/shared/99990101')).status()).toBe(404);
    await page.getByRole('button',{name:'Showcase',exact:true}).click();
    dialog=page.getByRole('dialog');
    await dialog.getByLabel('Upload visibility').selectOption('public');
    await expect(dialog.getByRole('link',{name:'View public inventory'})).toBeVisible();
    expect((await (await visitor.request.get('/api/shared/99990101')).json()).discs.length).toBe(exampleInventory.discs.length);
    const shared=await visitor.newPage();await shared.goto('/?shared=99990101');
    await expect(shared.getByText('Public inventory · read only',{exact:false})).toBeVisible();
    await dialog.getByLabel('Upload visibility').selectOption('private');
    await expect.poll(async()=>(await visitor.request.get('/api/shared/99990101')).status()).toBe(404);
    await dialog.getByRole('button',{name:'Sign out'}).click();
    await expect(dialog).toBeHidden();await page.getByRole('button',{name:'Showcase',exact:true}).click();
    await dialog.getByRole('button',{name:'Returning player? Sign in'}).click();
    await dialog.getByLabel('ZZZ UID').fill('99990101');await dialog.getByLabel('Passphrase').fill('fictional browser passphrase');
    await dialog.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(dialog.getByLabel('Upload visibility')).toHaveValue('private');
    expect((await (await page.request.get('/api/inventory')).json()).discs.length).toBe(exampleInventory.discs.length);
  }finally{await visitor.close();}
});
