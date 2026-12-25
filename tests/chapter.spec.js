import {test, expect} from '@playwright/test';

test('chapter statements, references, formulas, figures and instructor notes',async({page})=>{
  await page.goto('/');
  const chapter=page.locator('#chapitre6');
  await expect(chapter).toHaveAttribute('data-ready','true');
  await expect(chapter.locator('.theorem')).toHaveCount(20);
  await expect(chapter.locator('.paper')).toHaveCount(16);
  await expect(page.locator('#lem-comparaison-darboux .theorem-title')).toHaveText('Lemme 1');
  await expect(page.locator('#thm-fondamental-second .theorem-title')).toContainText('Second théorème');
  await expect(page.locator('.notes:visible')).toHaveCount(0);
  await expect(page.locator('.katex-error')).toHaveCount(0);
  expect(await chapter.evaluate(el=>[...el.querySelectorAll('.math')].every(m=>m.querySelector('.katex')))).toBe(true);
  expect(await chapter.evaluate(el=>[...el.querySelectorAll('a[href^="#"]')].every(a=>document.getElementById(a.hash.slice(1))))).toBe(true);
  await expect(chapter.locator('.diagram')).toHaveCount(4);
  expect(await page.evaluate(()=>[...document.images].every(img=>img.naturalWidth && img.alt))).toBe(true);
  await page.locator('#prp-encadrement-integrale').evaluate(el=>el.scrollIntoView());
  await expect(page.locator('#prp-encadrement-integrale')).toBeInViewport();
  const position=()=>page.locator('#prp-encadrement-integrale').evaluate(el=>el.getBoundingClientRect().top);
  const initial=await position();
  await page.click('#more'); await page.click('#notes');
  expect(Math.abs(await position()-initial)).toBeLessThan(2);
  await expect(chapter.locator('#question-raffinement span.notes').last()).toHaveText('vrai');
  await expect(chapter.locator('#question-raffinement span.notes').last()).toBeVisible();
  await expect(chapter.locator('#lem-critere-integrabilite-darboux, .next-lecture, #cours-23')).toHaveCount(0);
  await expect(chapter.locator('div.notes:visible').first()).toBeVisible();
  await page.click('#more'); await page.click('#notes');
  expect(Math.abs(await position()-initial)).toBeLessThan(2);
  await expect(chapter.locator('.notes:visible')).toHaveCount(0);
  for(const width of [1024,768,390]) {
    await page.setViewportSize({width,height:820});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('the first fundamental theorem figure stays under the ink in grid coordinates',async({page,context,browserName},info)=>{
  await page.goto('/?mouse=1');
  const grid=page.locator('#preuve-premier-tfa');
  const paper=grid.locator('.paper');
  const figure=grid.locator('img');
  const ink=paper.locator('path');
  await expect(figure).toBeVisible();
  await paper.evaluate(el=>el.scrollIntoView({block:'center'}));
  await grid.screenshot({path:'test-results/'+info.project.name+'-figure.png'});
  const bounds=await figure.boundingBox();
  await page.mouse.click(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await expect(ink).toHaveCount(1);

  async function aligned() {
    const [image,mark,area]=await Promise.all([figure.boundingBox(),ink.boundingBox(),paper.boundingBox()]);
    const unit=area.width/44;
    expect((image.x-area.x)/unit).toBeCloseTo(1,1);
    expect((image.y-area.y)/unit).toBeCloseTo(1,1);
    expect(image.width/unit).toBeCloseTo(22,1);
    expect(image.height/unit).toBeCloseTo(12,1);
    expect(Math.abs(mark.x+mark.width/2-image.x-image.width/2)).toBeLessThan(2);
    expect(Math.abs(mark.y+mark.height/2-image.y-image.height/2)).toBeLessThan(2);
  }
  await aligned();
  if(browserName==='chromium') {
    const session=await context.newCDPSession(page);
    await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:2});
    await expect.poll(()=>page.evaluate(()=>visualViewport.scale)).toBe(2);
    await aligned();
    await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
  }
  await page.setViewportSize({width:768,height:1024});
  await grid.locator('button').last().click();
  await expect(paper).toHaveAttribute('viewBox','0 0 44 26');
  await aligned();
  const shorter=grid.locator('button').first();
  for(let i=0;i<4;i++) await shorter.click();
  await expect(paper).toHaveAttribute('viewBox','0 0 44 14');
  await aligned();
  await expect(page.locator('#save-status')).toHaveText('Enregistré sur cet appareil');
  await page.reload();
  await expect(ink).toHaveCount(1);
  await aligned();
  await page.click('#eraser');
  await paper.evaluate(el=>el.scrollIntoView({block:'center'}));
  const rect=await figure.boundingBox();
  await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
  await expect(ink).toHaveCount(0);
  await expect(figure).toBeVisible();
  await page.click('#undo');
  await aligned();
});

test('native Quarto statements anchor new grids, with independent offline chapter and demo',async({page,context})=>{
  await page.goto('/');
  await expect(page.locator('#offline')).toContainText('disponible hors connexion');
  await page.click('#insert');
  await page.locator('#lem-comparaison-darboux + .slot button').click();
  await expect(page.locator('#lem-comparaison-darboux + .slot + .live .paper')).toHaveCount(1);
  await expect(page.locator('#save-status')).toHaveText('Enregistré sur cet appareil');
  await page.evaluate(async()=>{if(!navigator.serviceWorker.controller) await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));});
  await context.setOffline(true);
  await page.locator('.test-link').click();
  await expect(page.locator('#integration-darboux')).toHaveAttribute('data-ready','true');
  await expect(page.locator('#lem-raffinement .theorem-title')).toContainText('Lemme');
  await expect(page.locator('.live')).toHaveCount(0);
  await page.locator('.test-link').click();
  await expect(page.locator('#chapitre6 .live')).toHaveCount(1);
  await expect(page.locator('.katex-error')).toHaveCount(0);
  expect(await page.evaluate(()=>[...document.images].every(img=>img.naturalWidth))).toBe(true);
});

test('old grids survive the removal of the course divider and heading anchors',async({page})=>{
  await page.goto('/');
  await expect(page.locator('#chapitre6')).toHaveAttribute('data-ready','true');
  const backup=await page.evaluate(async()=>{
    const {fresh}=await import('./assets/storage.js');
    const data=fresh(document.querySelector('#chapitre6'));
    const index=data.spaces.findIndex(s=>s.id==='preuve-modification');
    const stroke={tool:'pen',color:'#03468F',width:.105,points:[[3,3,.5,0]]};
    // This grid was shortened before the chapter included a figure here.
    const short=data.spaces.find(s=>s.id==='preuve-premier-tfa');
    short.rows=6;
    short.strokes.push(stroke);
    data.spaces.splice(index+1,0,{id:'live-'+'a'.repeat(32),after:'cours-23',rows:8,strokes:[stroke]});
    for(const [i,after] of ['proprietes-integrale','integration-morceaux','integration-derivation'].entries()) {
      data.spaces.push({id:'live-'+String(i).repeat(32),after,rows:8,strokes:[stroke]});
    }
    return data;
  });
  page.on('dialog',dialog=>dialog.accept());
  await page.locator('#file').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await expect(page.locator('#preuve-modification + .slot + .live .paper path')).toHaveCount(1);
  await expect(page.locator('.live + .slot + .notes + #prp-encadrement-integrale')).toHaveCount(1);
  await expect(page.locator('#save-status')).toHaveText('Enregistré sur cet appareil');
  await page.reload();
  const restored=page.locator('#preuve-premier-tfa');
  await expect(restored.locator('.paper')).toHaveAttribute('viewBox','0 0 44 13');
  await expect(restored.locator('img')).toBeVisible();
  await expect(restored.locator('.paper path')).toHaveCount(1);
  await expect(restored.locator('button').first()).toBeDisabled();
  for(const id of ['prp-linearite-integrale','def-continue-par-morceaux','def-primitive']) {
    await expect(page.locator('.live:has(+ .slot + #'+id+') .paper path')).toHaveCount(1);
  }
});

test('readings scope required material and open on a cross-reference',async({page})=>{
  await page.goto('/');
  await expect(page.locator('#chapitre6')).toHaveAttribute('data-ready','true');
  await expect(page.locator('.lecture')).toHaveCount(1);
  await expect(page.locator('.toread > details[open]')).toHaveCount(5);
  await expect(page.locator('.reading .reading-label')).toHaveText(Array(5).fill('À lire'));
  await expect(page.locator('.reading .reading-title')).toHaveText('Intégration des fonctions continues par morceaux');
  await expect(page.locator('.lecture > h2')).toHaveCount(2);
  await expect(page.locator('.lecture h2 + .slot, .reading > summary + .slot')).toHaveCount(0);
  await expect(page.locator('.reading #cor-parties-max-integrables')).toHaveCount(0);
  await expect(page.locator('.reading #prp-unicite-primitive')).toHaveCount(0);
  const outside=await page.locator('#prp-encadrement-integrale').boundingBox();
  const inside=await page.locator('.reading #prp-partie-positive-integrable').boundingBox();
  expect(inside.x).toBeCloseTo(outside.x,1);
  expect(inside.width).toBeCloseTo(outside.width,1);
  const reading=page.locator('details').filter({has:page.locator('#thm-chasles')});
  await reading.locator('summary').click();
  await expect(page.locator('#thm-chasles')).toBeHidden();
  await page.locator('#preuve-integrabilite-morceaux a[href="#thm-chasles"]').click();
  await expect(page.locator('#thm-chasles')).toBeInViewport();
  await page.click('#insert');
  await page.locator('#preuve-chasles.onebox + .slot button').click();
  await expect(reading.locator('.live .paper')).toBeVisible();
  await page.click('#undo');
  await expect(reading.locator('.live')).toHaveCount(0);
  await page.click('#redo');
  await expect(reading.locator('.live')).toHaveCount(1);
  await expect(page.locator('.slot')).toHaveCount(await page.locator('.lecture :is(.block,.theorem,.onebox,.writing-space)').count());
});

test('both prepared and inserted handwriting survive folding and reload',async({page})=>{
  await page.goto('/test.html?mouse=1');
  const reading=page.locator('.toread-optional details');
  const summary=reading.locator('summary');
  await expect(summary).toContainText('Lecture facultative');
  await expect(summary).toContainText('Écart entre les deux sommes');
  const grid=reading.locator('#calcul-limite .paper');
  await expect(grid).toHaveCount(1);
  await expect(grid).toBeHidden();
  await summary.click();
  await grid.click({position:{x:60,y:40}});
  await page.click('#insert');
  await page.locator('#question-limite + .slot button').click();
  await reading.locator('.live .paper').click({position:{x:80,y:40}});
  await expect(reading.locator('.paper path')).toHaveCount(2);
  await summary.click();
  await expect(grid).toBeHidden();
  await summary.click();
  await expect(reading.locator('.paper path:visible')).toHaveCount(2);
  await expect(page.locator('#save-status')).toHaveText('Enregistré sur cet appareil');
  await page.reload();
  await expect(reading.locator('.paper path')).toHaveCount(2);
  await expect(grid).toBeHidden();
  await page.goto('/test.html?mouse=1#calcul-limite');
  await expect(grid).toBeInViewport();
  await expect(reading.locator('.paper path:visible')).toHaveCount(2);
});
