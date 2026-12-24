import {test, expect} from '@playwright/test';

test('browser pen capture, automatic laser, control interaction and touch scrolling',async({page,context})=>{
  const session=await context.newCDPSession(page);
  await page.goto('/test.html');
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

for(const side of ['left','top']) test('pinch zoom and two-axis touch panning keep the '+side+' toolbar in screen coordinates',async({page,context})=>{
  const session=await context.newCDPSession(page);
  await session.send('Emulation.setDeviceMetricsOverride',{width:1024,height:820,mobile:true,deviceScaleFactor:1});
  await page.goto('/test.html');
  const paper=page.locator('#calcul-sommes .paper');
  await paper.evaluate(el=>el.scrollIntoView({block:'center'}));
  if(side==='top') {
    await page.click('#more'); await page.click('#placement');
    await paper.evaluate(el=>el.scrollIntoView({block:'center'}));
  }
  const metrics=()=>page.evaluate(()=>{
    const left=document.body.dataset.toolbar==='left';
    const v=window.visualViewport;
    const r=document.querySelector('.bar').getBoundingClientRect();
    const button=document.querySelector('#pen').getBoundingClientRect();
    return {
      center:Math.round(Math.abs(left?r.top+r.height/2-v.offsetTop-v.height/2:r.left+r.width/2-v.offsetLeft-v.width/2)*v.scale),
      edge:Math.round((left?r.left-v.offsetLeft:r.top-v.offsetTop)*v.scale),
      length:Math.round((left?r.height:r.width)*v.scale),
      target:Math.round((left?button.width:button.height)*v.scale)
    };
  });
  const normal=await metrics();
  expect(normal.center).toBe(0);
  expect(normal.target).toBe(44);
  await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:2.5});
  await expect.poll(()=>page.evaluate(()=>visualViewport.scale)).toBeCloseTo(2.5);
  await expect.poll(metrics).toEqual(normal);
  for(let i=0;i<10;i++) {
    await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',
      touchPoints:[{x:310-i*16,y:260-i*15}]});
  }
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(()=>page.evaluate(()=>visualViewport.offsetLeft)).toBeGreaterThan(50);
  await expect.poll(()=>page.evaluate(()=>visualViewport.offsetTop)).toBeGreaterThan(50);
  await expect.poll(metrics).toEqual(normal);
  await expect(paper.locator('path')).toHaveCount(0);
  // Wait for touch inertia to end before tapping the visible marker button.
  await page.evaluate(()=>new Promise(resolve=>{
    let last, stable=0;
    function frame() {
      const current=visualViewport.pageLeft+','+visualViewport.pageTop;
      stable=current===last ? stable+1 : 0;
      last=current;
      if(stable>=5) resolve(); else requestAnimationFrame(frame);
    }
    frame();
  }));
  await expect.poll(metrics).toEqual(normal);
  const target=await page.locator('#marker').evaluate(el=>{
    const r=el.getBoundingClientRect();
    return {x:r.left+r.width/2-visualViewport.offsetLeft, y:r.top+r.height/2-visualViewport.offsetTop};
  });
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[target]});
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect(page.locator('#marker')).toHaveAttribute('aria-pressed','true');
  await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
  await expect.poll(metrics).toEqual(normal);
});
