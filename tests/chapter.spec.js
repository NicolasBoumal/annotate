import {test, expect} from '@playwright/test';

test('chapter statements, references, formulas, figures and instructor notes',async({page})=>{
  await page.goto('/');
  const chapter=page.locator('#chapitre6');
  await expect(chapter).toHaveAttribute('data-ready','true');
  await expect(chapter.locator(':scope > .theorem')).toHaveCount(20);
  await expect(chapter.locator('.paper')).toHaveCount(16);
  await expect(page.locator('#lem-comparaison-darboux .theorem-title')).toHaveText('Lemme 1');
  await expect(page.locator('#thm-fondamental-second .theorem-title')).toContainText('Second théorème');
  await expect(page.locator('.notes:visible')).toHaveCount(0);
  await expect(page.locator('.katex-error')).toHaveCount(0);
  expect(await chapter.evaluate(el=>[...el.querySelectorAll('.math')].every(m=>m.querySelector('.katex')))).toBe(true);
  expect(await chapter.evaluate(el=>[...el.querySelectorAll('a[href^="#"]')].every(a=>document.getElementById(a.hash.slice(1))))).toBe(true);
  await expect(chapter.locator('.diagram')).toHaveCount(4);
  expect(await page.evaluate(()=>[...document.images].every(img=>img.naturalWidth && img.alt))).toBe(true);
  await page.locator('#introduction .next-lecture').click();
  await expect(page.locator('#prp-encadrement-integrale')).toBeInViewport();
  const position=()=>page.locator('#cours-23').evaluate(el=>el.getBoundingClientRect().top);
  const initial=await position();
  await page.click('#more'); await page.click('#notes');
  expect(Math.abs(await position()-initial)).toBeLessThan(2);
  await expect(chapter.locator('#question-raffinement span.notes').last()).toHaveText('vrai');
  await expect(chapter.locator('#question-raffinement span.notes').last()).toBeVisible();
  await expect(chapter.locator('#lem-critere-integrabilite-darboux')).toBeVisible();
  await page.click('#more'); await page.click('#notes');
  expect(Math.abs(await position()-initial)).toBeLessThan(2);
  await expect(chapter.locator('.notes:visible')).toHaveCount(0);
  for(const width of [1024,768,390]) {
    await page.setViewportSize({width,height:820});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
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
