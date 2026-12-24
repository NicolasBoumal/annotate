import {test, expect} from '@playwright/test';

test('sparse curves, corners and dots keep their shape and raw input',async({page})=>{
  await page.goto('/test.html');
  await expect(page.locator('.lecture')).toHaveAttribute('data-ready','true');
  const result=await page.evaluate(async()=>{
    const {paint}=await import('/assets/ink.js');
    const paper=document.querySelector('.paper');
    function path(coords) {
      const points=coords.map(([x,y],i)=>Object.freeze([x,y,.5,i*8]));
      const node=paint({tool:'pen',color:'#03468F',width:.105,points:Object.freeze(points)});
      paper.append(node);
      return node;
    }
    const circle=t=>[3+Math.cos(t),2+Math.sin(t)];
    const loop=path(Array.from({length:13},(_,i)=>circle(i*Math.PI/6)));
    const inside=(node,p)=>node.isPointInFill(new DOMPoint(...p));
    const onCircle=Array.from({length:96},(_,i)=>inside(loop,circle(i*Math.PI/48)));
    const sigma=path([[5,1],[6,1],[7,1],[6,2],[7,3],[5,3]]);
    const corners=[[7,1],[6,2],[7,3],[6.5,1.5],[6.5,2.5],[6,3]];
    const dot=path([[9,2]]).getBBox();
    // Alternating small input errors must not show up as serrated edges.
    const line=path(Array.from({length:51},(_,i)=>[1+i*.06,5+(i%2 ? .025 : -.025)]));
    const steady=Array.from({length:40},(_,i)=>[1.3+i*.06,5])
      .every(([x,y])=>inside(line,[x,y-.04]) && inside(line,[x,y+.04]));
    return {steady,missed:onCircle.filter(v=>!v).length, hollow:!inside(loop,[3,2]),
      corners:corners.filter(p=>!inside(sigma,p)), dot:[dot.x+dot.width/2,dot.y+dot.height/2,dot.width,dot.height]};
  });
  expect(result.missed).toBe(0);
  expect(result.steady).toBe(true);
  expect(result.hollow).toBe(true);
  expect(result.corners).toEqual([]);
  expect(result.dot[0]).toBeCloseTo(9,2);
  expect(result.dot[1]).toBeCloseTo(2,2);
  expect(result.dot[2]).toBeCloseTo(result.dot[3],3);
});

test('batched Pencil samples render identically live, after lift and on reload',async({page})=>{
  await page.goto('/test.html');
  const paper=page.locator('#calcul-sommes .paper');
  const live=await paper.evaluate(async el=>{
    const rect=el.getBoundingClientRect();
    const event=(type,x,y)=>new PointerEvent(type,{bubbles:true,cancelable:true,
      pointerType:'pen',pointerId:45,pressure:.5,clientX:rect.left+x,clientY:rect.top+y});
    el.dispatchEvent(event('pointerdown',30,50));
    const movement=event('pointermove',80,51);
    Object.defineProperty(movement,'getCoalescedEvents',{value:()=>[
      event('pointermove',47,40),event('pointermove',63,44),event('pointermove',80,50)
    ]});
    el.dispatchEvent(movement);
    await new Promise(requestAnimationFrame);
    const d=el.querySelector('path').getAttribute('d');
    el.dispatchEvent(event('pointerup',80,50));
    return d;
  });
  await expect(page.locator('#pencil-data')).toContainText('4 points');
  await expect(paper.locator('path')).toHaveAttribute('d',live);
  await expect(page.locator('#save-status')).toHaveText('Enregistré sur cet appareil');
  await page.reload();
  await expect(paper.locator('path')).toHaveAttribute('d',live);
});

test('fast strokes resist pressure ripples while slow strokes retain them',async({page})=>{
  await page.goto('/test.html');
  const paper=page.locator('#calcul-sommes .paper');
  const result=await paper.evaluate(async el=>{
    const {paint}=await import('/assets/ink.js');
    function profile(dt) {
      // Identical path and pressure samples. Only the time between them differs.
      const points=Array.from({length:49},(_,i)=>[1+i*.4,2,.5+.48*Math.sin(i*Math.PI/4),i*dt]);
      const path=paint({tool:'pen',color:'#03468F',width:.105,points});
      el.append(path);
      const covers=(x,offset)=>path.isPointInFill(new DOMPoint(x,2+offset));
      const samples=Array.from({length:160},(_,i)=>2+i*.1);
      return {
        even:samples.every(x=>covers(x,.049) && !covers(x,.056)),
        contrast:samples.some(x=>!covers(x,.049)) && samples.some(x=>covers(x,.056))
      };
    }
    return {fast:profile(8),slow:profile(40)};
  });
  expect(result.fast.even).toBe(true);
  expect(result.slow.contrast).toBe(true);
});
