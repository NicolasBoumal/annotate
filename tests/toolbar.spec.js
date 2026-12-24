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

test('toolbar and options fit the screen in both orientations',async({page})=>{
  await page.goto('/test.html');
  const bar=page.locator('.bar');
  await expect(bar).toBeVisible();
  for(const [width,height] of [[1024,768],[768,1024],[390,844],[320,568],[844,390]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(()=>window.scrollTo(0,0));
    await expect.poll(()=>page.evaluate(()=>{
      const r=document.querySelector('.bar').getBoundingClientRect();
      return r.top>=0 && r.bottom<=document.querySelector('#introduction').getBoundingClientRect().top &&
        r.left>=0 && r.right<=innerWidth && r.height<110;
    })).toBe(true);
    await page.evaluate(()=>window.scrollTo(0,500));
    await page.locator('#more').click();
    const menu=await page.locator('.menu').boundingBox();
    expect(menu.x).toBeGreaterThanOrEqual(0);
    expect(menu.x+menu.width).toBeLessThanOrEqual(width+1);
    expect(menu.y+menu.height).toBeLessThanOrEqual(height+1);
    await page.locator('#more').click();
    expect((await bar.boundingBox()).y).toBeCloseTo(10,0);
  }
});
