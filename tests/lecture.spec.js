import {test, expect} from '@playwright/test';
const paper='#calcul-sommes .paper';
async function ready(page,url='/test.html') {
  page.on('pageerror',error=>console.error(error));
  await page.goto(url);
  await expect(page.locator('.lecture')).toHaveAttribute('data-ready','true');
}
async function stroke(page,selector=paper,type='pen',y=40) {
  await page.locator(selector).evaluate((target,[type,y])=>{
    const rect=target.getBoundingClientRect();
    for(const [name,x,d] of [['pointerdown',30,0],['pointermove',65,15],['pointermove',82,2],['pointerup',100,1]]) {
      target.dispatchEvent(new PointerEvent(name,{clientX:rect.left+x,clientY:rect.top+y+d,
        pressure:.7,pointerType:type,pointerId:59,bubbles:true,cancelable:true}));
    }
  },[type,y]);
}
test('ink, marker, eraser, laser, slider, instructor notes and persistence',async({page},info)=>{
  await ready(page);
  await page.screenshot({path:'test-results/'+info.project.name+'.png'});
  const marks=page.locator(paper+' path');
  await stroke(page,paper,'touch');
  await stroke(page,paper,'mouse');
  await expect(marks).toHaveCount(0);
  await stroke(page);
  await expect(marks).toHaveCount(1);
  await expect(marks.first()).toHaveAttribute('fill','#03468F');
  await page.click('#marker');
  await stroke(page,paper,'pen',112);
  await expect(marks).toHaveCount(2);
  await page.click('#eraser'); await stroke(page);
  await expect(marks).toHaveCount(1);
  await page.click('#undo'); await expect(marks).toHaveCount(2);
  await page.click('#redo'); await expect(marks).toHaveCount(1);
  await page.click('#pen');
  await stroke(page,'h1');
  await expect(page.locator('.laser path')).toHaveCount(1);
  await expect(page.locator('.laser path')).toHaveCount(0);
  await stroke(page,'#n');
  await expect(page.locator('.laser path')).toHaveCount(0);
  await page.click('#laser'); await stroke(page);
  await expect(page.locator('.laser path')).toHaveCount(1);
  await expect(marks).toHaveCount(1);
  await page.locator('#n').press('ArrowRight');
  await expect(page.locator('#count')).toHaveText('6');
  await expect(page.locator('#plot rect')).toHaveCount(12);
  await expect(page.locator('.instructor').first()).toBeHidden();
  await page.click('#more'); await page.click('#notes');
  await expect(page.locator('.instructor').first()).toBeVisible();
  await expect(page.locator('#save-status')).toHaveText('Enregistré sur cet appareil');
  await page.reload(); await expect(marks).toHaveCount(1);
  await expect(page.locator('.instructor').first()).toBeHidden();
});
test('insertion, resizing, stable scroll, backup and restore',async({page,browser,baseURL})=>{
  await ready(page);
  await page.evaluate(()=>window.scrollTo(0,395));
  const top=()=>page.locator('#question-rectangles').evaluate(el=>el.getBoundingClientRect().top);
  const initial=await top();
  const add=page.locator('#question-rectangles + .slot button');
  await expect(add).toBeHidden();
  await page.click('#insert');
  await expect(add).toBeVisible();
  await add.click();
  await expect(add).toBeHidden();
  expect(await top()).toBeCloseTo(initial,0);
  const live=page.locator('.live');
  const id=await live.getAttribute('id');
  await stroke(page,'.live .paper','pen',170);
  const height=async()=> (await live.boundingBox()).height;
  const before=await height();
  await live.locator('button').first().click();
  expect(await height()).toBe(before);
  await live.locator('button').last().click();
  expect(await height()).toBeGreaterThan(before);
  expect(await top()).toBeCloseTo(initial,0);
  await page.click('#undo'); expect(await height()).toBe(before);
  await page.click('#redo');
  await expect(page.locator('#save-status')).toHaveText('Enregistré sur cet appareil');
  await page.reload();
  await expect(live).toHaveAttribute('id',id);
  await expect(live.locator('path')).toHaveCount(1);
  const downloading=page.waitForEvent('download');
  await page.click('#more'); await page.click('#backup');
  const file=await (await downloading).path();
  const other=await browser.newPage({baseURL});
  await ready(other);
  await expect(other.locator('.live')).toHaveCount(0);
  other.on('dialog',d=>d.accept());
  await other.locator('#file').setInputFiles(file);
  await expect(other.locator('.live path')).toHaveCount(1);
  await expect(other.locator('.live')).toHaveAttribute('id',id);
  await other.locator('#file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await expect(other.locator('.notice')).toContainText('incompatible');
  await expect(other.locator('.live path')).toHaveCount(1);
  await other.click('#undo'); await expect(other.locator('.live')).toHaveCount(0);
  await other.close();
});
test('real mouse pointer capture in test mode and narrow screens',async({page})=>{
  await ready(page,'/test.html?mouse=1');
  await page.locator(paper).evaluate(el=>el.scrollIntoView({block:'center'}));
  const r=await page.locator(paper).boundingBox();
  await page.mouse.move(r.x+18,r.y+20);
  await page.mouse.down(); await page.mouse.move(r.x+168,r.y+45,{steps:10}); await page.mouse.up();
  await expect(page.locator(paper+' path')).toHaveCount(1);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(page.locator(paper+' path')).toHaveCount(1);
});
test('offline reload',async({page,context})=>{
  await ready(page);
  await expect(page.locator('#offline')).toContainText('disponible hors connexion');
  await page.evaluate(async()=>{if(!navigator.serviceWorker.controller) await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}))});
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.lecture')).toHaveAttribute('data-ready','true');
  await expect(page.locator('.math.inline .katex').first()).toBeVisible();
  await expect(page.locator('.math.display .katex-display')).toBeVisible();
  await expect(page.locator('.katex-error')).toHaveCount(0);
  expect(await page.evaluate(async () => {
    const faces=await document.fonts.load('20px KaTeX_Main');
    return faces.some(face=>face.status==='loaded');
  })).toBe(true);
  await stroke(page);
  await expect(page.locator(paper+' path')).toHaveCount(1);
});

test('cross-tab edits cannot silently replace newer work',async({page,context})=>{
  await ready(page);
  const second=await context.newPage();
  await ready(second);
  await stroke(page);
  await expect(page.locator('#save-status')).toHaveText('Enregistré sur cet appareil');
  await second.click('#marker');
  await stroke(second);
  await expect(second.locator('.notice')).toContainText('Autre session');
  await page.reload();
  await expect(page.locator(paper+' path')).toHaveAttribute('class','pen');
});
