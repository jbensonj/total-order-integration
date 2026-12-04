import {test,expect} from '@playwright/test';
import {exampleInventory,splitExampleInventory} from './fixture.mjs';
const tab=page=>page.getByRole('tab',{name:'Drive Disc Optimizer'});
const equip=page=>page.locator('#disc-build-comparison');

async function openAccount(page) {
  await page.getByRole('button',{name:'Account',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByRole('button',{name:'Import Scanner.Next inventory',exact:true})).toBeVisible();
  return dialog;
}

function uploadInventory(dialog,inventory) {
  return dialog.getByLabel('Scanner.Next inventory file').setInputFiles({
    name:'discs.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(inventory))
  });
}

async function loadShowcaseAndInventory(page) {
  const dialog=await openAccount(page);
  await dialog.getByLabel('ZZZ UID').fill('99990200');
  await dialog.getByRole('button',{name:'Load agents'}).click();
  await expect(dialog.getByText(/1 visible showcase agent/)).toBeVisible();
  await uploadInventory(dialog,exampleInventory);
  await expect(dialog.getByText('9 discs',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  await expect(page.getByRole('button',{name:'Find builds'})).toBeEnabled();
}

test('both result layouts, saved disc farming, objective switch and circular mobile dial',async({page})=>{
  await page.goto('/');
  await tab(page).click();
  await loadShowcaseAndInventory(page);
  await page.getByRole('button',{name:'Find builds'}).click();
  await expect(equip(page).getByRole('table',{name:'Six discs to equip'})).toBeVisible();
  await expect(equip(page).locator('tbody tr')).toHaveCount(6);
  await expect(equip(page).getByRole('heading',{name:'Discs to keep'})).toBeVisible();
  await equip(page).getByRole('button',{name:'Highest damage calculation assumptions'}).click();
  await expect(equip(page).getByRole('note')).toContainText('solo Sharp hit');
  const farm=page.locator('.farm');
  await expect(farm.getByText('Slot 1',{exact:true})).toBeVisible();
  await expect(farm.locator('.route')).toContainText('saved slot 3');
  await farm.getByRole('radio',{name:/Random slot/}).check();
  await expect(farm.getByText('Any slot',{exact:true})).toBeVisible();
  await farm.getByText('Craft details',{exact:true}).click();
  await expect(farm.getByText(/3 Hi-Fi Master Copies/)).toBeVisible();
  await farm.getByRole('radio',{name:/Slot \+ calibrator \+ 2 cores/}).check();
  await expect(farm.getByText(/6 Hi-Fi Master Copies.*2 Resonating Cores/)).toBeVisible();
  await farm.getByRole('radio',{name:'Highest damage',exact:true}).check();
  await expect(farm.getByText('Recommended set',{exact:true})).toBeVisible();
  const dialog=await openAccount(page);
  await uploadInventory(dialog,splitExampleInventory);
  await expect(dialog.getByText(`${splitExampleInventory.discs.length} discs`,{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  await expect(equip(page)).toHaveCount(0);
  await page.getByRole('button',{name:'Find builds'}).click();
  await expect(equip(page).getByRole('table',{name:'Two builds compared by slot'})).toBeVisible();
  await expect(equip(page).getByText('Same disc',{exact:true})).toHaveCount(4);
  await expect(equip(page).locator('tr.changed')).toHaveCount(2);
  await page.setViewportSize({width:390,height:844});
  const dial=farm.locator('.dial');
  await expect(dial).toBeVisible();
  const size=await dial.boundingBox();
  expect(Math.abs(size.width-size.height)).toBeLessThan(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});

test('real upload requires showcased gear; failed input keeps last inventory',async({page})=>{
  await page.goto('/');await tab(page).click();
  await expect(page.getByRole('button',{name:'Try example'})).toHaveCount(0);
  await expect(page.getByRole('combobox',{name:'Example',exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Scanner.Next inventory file')).toHaveCount(0);
  const dialog=await openAccount(page);
  const picker=dialog.getByLabel('Scanner.Next inventory file');
  await uploadInventory(dialog,exampleInventory);
  await expect(dialog.getByText('9 discs',{exact:true})).toBeVisible();
  await picker.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('[{}]')});
  await expect(dialog.getByRole('alert')).toContainText('Disc 1');
  await expect(dialog.getByText('9 discs',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  await expect(page.getByRole('button',{name:'Find builds'})).toBeDisabled();
  await expect(page.getByText('9 discs',{exact:true})).toBeVisible();
  await expect(page.getByText(/Open Account to load your showcased agents/)).toBeVisible();
});

test('four-piece selection accepts multiple alternatives and leaves all filters optional',async({page})=>{
  await page.goto('/');await tab(page).click();
  await loadShowcaseAndInventory(page);
  await page.getByRole('button',{name:'Set filter · All sets'}).click();
  await page.getByLabel('Required four-piece set').selectOption('Monument of the Star');
  await page.getByLabel('Thorned Rose',{exact:true}).check();
  await page.getByLabel('Woodpecker Electro',{exact:true}).check();
  await page.getByRole('button',{name:'Find builds'}).click();
  await expect(equip(page).getByRole('table')).toBeVisible();
  await expect(page.locator('.farm').getByText('25.3%',{exact:true})).toBeVisible();
  await page.getByLabel('Required four-piece set').selectOption('Swing Jazz');
  await page.getByRole('button',{name:'Find builds'}).click();
  await expect(equip(page)).toContainText('No complete build qualifies');
  await expect(page.locator('.farm')).toHaveCount(0);
});

test('a partial scan displays rejected rows and waits for explicit import of checked pieces',async({page})=>{
  await page.goto('/');
  const dialog=await openAccount(page);
  await uploadInventory(dialog,exampleInventory);await expect(dialog.getByText('9 discs',{exact:true})).toBeVisible();
  const partial=[...exampleInventory.discs.slice(0,2),{}];
  await uploadInventory(dialog,partial);
  const review=dialog.getByRole('region',{name:'Review incomplete import'});
  await expect(review).toContainText('1 of 3 rows need correction');
  await expect(dialog.getByText('9 discs',{exact:true})).toBeVisible();
  await review.getByText('Review affected rows').click();await expect(review).toContainText('Disc 3');
  await review.getByRole('button',{name:'Keep current inventory'}).click();
  await expect(dialog.getByText('9 discs',{exact:true})).toBeVisible();
  await uploadInventory(dialog,partial);
  await review.getByRole('button',{name:'Import 2 valid discs and skip 1'}).click();
  await expect(review).not.toBeVisible();await expect(dialog.getByText('2 discs',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  await tab(page).click();
  await expect(page.getByText('2 discs',{exact:true})).toBeVisible();
});
