import {test, expect} from '@playwright/test';

test('fullscreen follows the browser and preserves annotations',async({page})=>{
  await page.goto('/test.html?mouse=1');
  const button=page.locator('#fullscreen');
  const grid=page.locator('#calcul-sommes .paper');
  await grid.evaluate(el=>el.scrollIntoView({block:'center'}));
  const area=await grid.boundingBox();
  await page.mouse.click(area.x+40,area.y+40);
  await expect(grid.locator('path')).toHaveCount(1);
  if(!await page.evaluate(()=>document.fullscreenEnabled ?? document.webkitFullscreenEnabled)) {
    await expect(button).toBeHidden();
    return;
  }
  await button.click();
  await expect(button).toHaveAccessibleName('Quitter le plein écran');
  expect(await page.evaluate(()=>document.fullscreenElement===document.documentElement)).toBe(true);
  await button.click();
  await expect(button).toHaveAccessibleName('Plein écran');
  await button.click();
  await expect(button).toHaveAccessibleName('Quitter le plein écran');
  await page.evaluate(()=>document.exitFullscreen());
  await expect(button).toHaveAccessibleName('Plein écran');
  await expect(grid.locator('path')).toHaveCount(1);
});

test('left is the default and the placement follows the lecturer across pages',async({page})=>{
  await page.goto('/');
  const body=page.locator('body');
  await expect(body).toHaveAttribute('data-toolbar','left');
  await page.locator('#prp-encadrement-integrale').evaluate(el=>el.scrollIntoView());
  const offset=()=>page.evaluate(()=>{
    const top=document.body.dataset.toolbar==='left'?0:document.querySelector('.bar').getBoundingClientRect().bottom;
    return document.querySelector('#prp-encadrement-integrale').getBoundingClientRect().top-top;
  });
  const start=await offset();
  await page.click('#marker');
  await page.click('#more');
  await page.getByRole('button',{name:'Placer la barre en haut'}).click();
  await expect(body).toHaveAttribute('data-toolbar','top');
  await expect(page.locator('#marker')).toHaveAttribute('aria-pressed','true');
  expect(Math.abs(await offset()-start)).toBeLessThan(2);
  await page.goto('/test.html');
  await expect(body).toHaveAttribute('data-toolbar','top');
  await page.click('#more');
  await page.getByRole('button',{name:'Placer la barre à gauche'}).click();
  await page.reload();
  await expect(body).toHaveAttribute('data-toolbar','left');
});

for(const side of ['left','top']) {
  test(side+' toolbar and open menu disappear only in print',async({page})=>{
    await page.goto('/test.html');
    if(side==='top') { await page.click('#more'); await page.click('#placement'); }
    await expect(page.locator('body')).toHaveAttribute('data-toolbar',side);
    await page.click('#more');
    await expect(page.locator('.menu')).toBeVisible();
    await page.emulateMedia({media:'print'});
    await expect(page.locator('.bar')).toBeHidden();
    await expect(page.locator('.menu')).toBeHidden();
    await expect(page.locator('body')).toHaveCSS(side==='left'?'padding-left':'padding-top','0px');
    await expect(page.locator('#calcul-sommes .paper')).toBeVisible();
    await page.emulateMedia({media:'screen'});
    await expect(page.locator('.bar')).toBeVisible();
  });

  test(side+' toolbar and menu fit in portrait, landscape and short windows',async({page})=>{
    await page.goto('/test.html');
    if(side==='top') { await page.click('#more'); await page.click('#placement'); }
    await expect(page.locator('body')).toHaveAttribute('data-toolbar',side);
    for(const [width,height] of [[1024,768],[768,1024],[390,844],[320,568],[844,390],[568,320]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.scrollTo(0,0));
      await expect.poll(()=>page.evaluate(side=>{
        const bar=document.querySelector('.bar'), b=bar.getBoundingClientRect();
        const intro=document.querySelector('#introduction').getBoundingClientRect();
        const buttons=[...bar.querySelectorAll('.group button:not([hidden])')];
        return b.left>=0 && b.top>=0 && b.bottom<=innerHeight+1 && b.right<=innerWidth+1 &&
          (side==='left'?b.right<=intro.left && b.width<110:b.bottom<=intro.top && b.height<110) &&
          buttons.every(button=>{
            const r=button.getBoundingClientRect();
            return r.width>0 && r.height>0 && r.top>=b.top && r.bottom<=b.bottom && r.left>=b.left && r.right<=b.right;
          });
      },side),width+' x '+height).toBe(true);
      await page.evaluate(()=>window.scrollTo(0,500));
      await page.click('#more');
      const menu=await page.locator('.menu').boundingBox();
      const bar=await page.locator('.bar').boundingBox();
      expect(menu.x).toBeGreaterThanOrEqual(side==='left'?bar.x+bar.width:0);
      expect(menu.x+menu.width).toBeLessThanOrEqual(width+1);
      expect(menu.y).toBeGreaterThanOrEqual(side==='top'?bar.y+bar.height:0);
      expect(menu.y+menu.height).toBeLessThanOrEqual(height+1);
      await page.click('#more');
      expect(side==='left'?bar.x:bar.y).toBeCloseTo(10,0);
    }
  });
}
