import {test, expect} from '@playwright/test';

async function setup(page) {
  page.on('pageerror',error=>{throw error;});
  await page.goto('/test.html?mouse=1');
  const grid=page.locator('#calcul-sommes .paper');
  await grid.evaluate(el=>el.scrollIntoView({block:'center'}));
  const box=await grid.boundingBox();
  const xy=([x,y])=>[box.x+x*box.width/44,box.y+y*box.width/44];
  async function draw(...points) {
    await page.mouse.move(...xy(points[0]));
    await page.mouse.down();
    for(const p of points.slice(1)) await page.mouse.move(...xy(p));
    await page.mouse.up();
  }
  return {grid,draw,xy,selected:grid.locator('path.selected'),marks:grid.locator('path')};
}

test('lasso catches a crossing between samples and a dot, then moves the whole group',async({page})=>{
  const {grid,draw,xy,selected,marks}=await setup(page);
  await draw([3,3],[24,3]);
  await draw([10,4]);
  await draw([12,5]);
  const shapes=()=>marks.evaluateAll(paths=>paths.map(p=>p.getAttribute('d')));
  const before=await shapes();
  await page.click('#lasso');
  await draw([8,3],[10,1],[12.5,3],[10,5.5],[8,3]);
  await expect(selected).toHaveCount(2);
  await expect(marks.last()).not.toHaveClass(/selected/);
  // Grab the far end of the selected line, outside the traced loop.
  await draw([21,3],[24,5],[25,6]);
  const after=await shapes();
  expect(after[0]).not.toBe(before[0]);
  expect(after[1]).not.toBe(before[1]);
  expect(after[2]).toBe(before[2]);
  await expect(selected).toHaveCount(2);
  await page.click('#undo');
  expect(await shapes()).toEqual(before);
  await expect(grid.locator('polygon')).toHaveCount(0);
  await page.click('#redo');
  expect(await shapes()).toEqual(after);
  // A second drag constrained at the corner keeps relative positions.
  await draw([13,5],[16,5],[16,8],[13,8],[13,5]);
  await expect(selected).toHaveCount(2);
  await draw([14,6],[1,-1]);
  const bounds=await selected.evaluateAll(paths=>paths.map(p=>[p.getBBox().x,p.getBBox().y]));
  for(const v of bounds[0]) {
    expect(v).toBeGreaterThanOrEqual(-.002);
    expect(v).toBeLessThan(.1);
  }
  expect(bounds[1][0]).toBeCloseTo(7,0);
  expect(bounds[1][1]).toBeCloseTo(1,0);
  await page.mouse.click(...xy([35,6]));
  await expect(selected).toHaveCount(0);
  await expect(page.locator('#save-status')).toHaveText('Enregistré sur cet appareil');
  const saved=await shapes();
  await page.reload();
  await expect(marks).toHaveCount(3);
  expect(await shapes()).toEqual(saved);
});

test('grazing highlighter ink, tap menu, independent palettes and reversible deletion',async({page},info)=>{
  const {draw,xy,selected,marks}=await setup(page);
  await draw([13,5],[16,5]);
  await page.click('#marker');
  await draw([3,4],[32,4]);
  await page.click('#lasso');
  // Only the bottom edge of the highlighter enters this loop.
  await draw([11,4.2],[17,4.2],[18,5.8],[13,6.3],[11,4.2]);
  await expect(selected).toHaveCount(2);
  const menu=page.locator('.selection-menu');
  await page.mouse.click(...xy([14,5]));
  await expect(menu).toBeVisible();
  await page.screenshot({path:'test-results/lasso-'+info.project.name+'.png'});
  await menu.getByRole('button',{name:'Stylo · Violet'}).click();
  await expect(marks.first()).toHaveAttribute('fill','#82218B');
  await expect(marks.last()).toHaveAttribute('fill','#91CDFF');
  await page.mouse.click(...xy([14,5]));
  await menu.getByRole('button',{name:'Surligneur · Rose'}).click();
  await expect(marks.last()).toHaveAttribute('fill','#FFC3EA');
  await page.mouse.click(...xy([14,5]));
  await menu.getByText('Supprimer').click();
  await expect(marks).toHaveCount(0);
  await page.click('#undo');
  await expect(marks).toHaveCount(2);
  await expect(marks.last()).toHaveAttribute('fill','#FFC3EA');
  await page.click('#undo');
  await expect(marks.last()).toHaveAttribute('fill','#91CDFF');
  await page.click('#undo');
  await expect(marks.first()).toHaveAttribute('fill','#03468F');
  await page.click('#redo');
  await expect(marks.first()).toHaveAttribute('fill','#82218B');
});

test('Pencil selection ignores fingers and rolls back interrupted drags',async({page})=>{
  const {grid,draw,selected,marks}=await setup(page);
  await draw([5,4],[20,4]);
  const original=await marks.getAttribute('d');
  await page.click('#lasso');
  async function input(type,points,end='pointerup') {
    await grid.evaluate((el,{type,points,end})=>{
      const r=el.getBoundingClientRect();
      points.forEach(([x,y],i)=>el.dispatchEvent(new PointerEvent(!i?'pointerdown':i===points.length-1?end:'pointermove',{
        pointerType:type,pointerId:42,clientX:r.left+x*r.width/44,clientY:r.top+y*r.width/44,bubbles:true,cancelable:true
      })));
    },{type,points,end});
  }
  const loop=[[10,2],[13,3],[12,6],[9,4],[10,2]];
  await input('touch',loop);
  await expect(selected).toHaveCount(0);
  await input('pen',loop);
  await expect(selected).toHaveCount(1);
  await input('touch',[[11,4],[15,8]]);
  await expect(selected).toHaveCount(1);
  await input('pen',[[11,4],[15,8],[16,8]],'pointercancel');
  await expect(marks).not.toHaveAttribute('transform',/.+/);
  await expect(marks).toHaveAttribute('d',original);
  await input('pen',loop);
  await page.click('#pen');
  await expect(selected).toHaveCount(0);
  await expect(grid.locator('polygon')).toHaveCount(0);
  await page.click('#undo');
  await expect(marks).toHaveCount(0);
});
