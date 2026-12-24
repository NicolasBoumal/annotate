import {test, expect} from '@playwright/test';

test('browser pen capture, automatic laser, control interaction and touch scrolling',async({page,context})=>{
  const session=await context.newCDPSession(page);
  await page.goto('/');
  const paper=page.locator('#calcul-sommes .paper');
  await paper.evaluate(el=>el.scrollIntoView({block:'center'}));
  async function pen(x,y,dx,dy) {
    for(const [type,step] of [['mousePressed',0],['mouseMoved',.5],['mouseMoved',1],['mouseReleased',1]]) {
      await session.send('Input.dispatchMouseEvent',{type, x:x+step*dx, y:y+step*dy,
        button:'left', buttons:type==='mouseReleased'?0:1, pointerType:'pen', clickCount:1,
        force:type==='mouseReleased'?0:.6});
    }
  }
  const r=await paper.boundingBox();
  await pen(r.x+20,r.y+20,100,75);
  await expect(paper.locator('path')).toHaveCount(1);
  await expect(page.locator('#pencil-data')).toContainText('pen');
  await pen(r.x+38,r.y-51,100,18);
  await expect(page.locator('.laser path')).toHaveCount(1);
  const slider=page.locator('#n');
  const box=await slider.boundingBox();
  await pen(box.x+box.width*.7,box.y+box.height/2,40,0);
  expect(Number(await slider.inputValue())).toBeGreaterThan(5);
  await page.click('#laser');
  const n=await slider.inputValue();
  await pen(box.x+25,box.y+box.height/2,50,0);
  expect(await slider.inputValue()).toBe(n);
  await page.click('#pen');
  const top=await page.evaluate(()=>scrollY);
  for(let i=0;i<8;i++) {
    await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:300,y:r.y+180-17*i}]});
  }
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(top+50);
  await expect(paper.locator('path')).toHaveCount(1);
});
