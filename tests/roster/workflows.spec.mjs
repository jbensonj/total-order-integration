import {test,expect} from '@playwright/test';
import {exampleInventory} from '../optimizer/fixture.mjs';

test('a loaded showcase uses the selected agent’s own gear and handles limited objective coverage',async({page})=>{
  const gear=[
    {id:1041,owner:'Soldier 11',mindscape:'M3',w_engine_id:14104,w_engine:'The Brimstone',refinement:'R2'},
    {id:1041+10000,owner:'Unknown test agent',mindscape:null,w_engine_id:null,w_engine:null,refinement:null},
  ];
  await page.route('**/api/showcase/99990103',route=>route.fulfill({json:{uid:'99990103',ttl:20,agents:gear}}));
  await page.goto('/');
  await page.getByRole('button',{name:'Account',exact:true}).click();
  const modal=page.getByRole('dialog');
  await modal.getByLabel('ZZZ UID').fill('99990103');await modal.getByRole('button',{name:'Load agents'}).click();
  await expect(modal.getByText(/2 visible showcase agents/)).toBeVisible();
  await modal.getByLabel('Scanner.Next inventory file').setInputFiles({name:'example.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exampleInventory))});
  await expect(modal.getByText('9 discs',{exact:true})).toBeVisible();
  await modal.getByRole('button',{name:'Close',exact:true}).click();
  await page.getByRole('tab',{name:'Drive Disc Optimizer'}).click();
  await page.getByRole('button',{name:'Find builds'}).click();
  await expect(page.getByRole('table',{name:'Six discs to equip'})).toBeVisible();
  await page.locator('#disc-build-comparison').getByRole('button',{name:'Highest damage calculation assumptions'}).click();
  await expect(page.getByRole('note')).toContainText('Bellowing Flame, skill level 14');
  await expect(page.getByText(/Estimated Classic score unavailable/)).toBeVisible();
  await page.getByRole('combobox',{name:'Agent',exact:true}).selectOption('11041');
  await expect(page.getByRole('button',{name:'Find builds'})).toBeDisabled();
  await expect(page.getByRole('table',{name:'Six discs to equip'})).toBeHidden();
});
