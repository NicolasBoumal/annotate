import {getStroke} from './vendor/freehand.js';
import {columns} from './storage.js';

const ns = 'http://www.w3.org/2000/svg';
const clamp = (x,max) => Math.min(max,Math.max(0,x));
const round = value => Math.round(value*1000)/1000;

export function svgNode(name, attrs={}) {
  const node=document.createElementNS(ns,name);
  for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  return node;
}

// Keep the original samples in grid units. Freehand's distance thresholds are in pixels.
function outline(stroke) {
  const pen=stroke.tool==='pen';
  const points=stroke.points.map(([x,y,p])=>[x*32,y*32,p]);
  const ring=getStroke(points,{
    size:stroke.width*32, thinning:pen ? .2 : 0, simulatePressure:false,
    smoothing:pen ? .45 : .6, streamline:pen ? .24 : .4, last:true
  });
  return 'M'+ring.map(([x,y])=>round(x/32)+','+round(y/32)).join(' ')+'Z';
}

export function paint(stroke) {
  return svgNode('path',{d:outline(stroke),fill:stroke.color, class:stroke.tool});
}

// Squared point-to-segment distance. An eraser can cross a sparse straight stroke
// without touching any of its stored samples.
function distance2([x,y],[a,b],[c,d]) {
  const u=c-a, v=d-b, t=clamp(((x-a)*u+(y-b)*v)/(u*u+v*v || 1),1);
  return (a+t*u-x)**2+(b+t*v-y)**2;
}
function touches(stroke,p) {
  const limit=(.32+stroke.width/2)**2;
  return stroke.points.some((a,i,points)=>distance2(p,a,points[i+1]||a)<=limit);
}

const controls = 'button,input,label,select,a,textarea,summary,[contenteditable],[data-interactive],.bar,.menu';
export function input(api) {
  const mouse = new URLSearchParams(location.search).get('mouse')==='1';
  const laser = svgNode('svg',{class:'laser','aria-hidden':'true'});
  document.body.append(laser);
  let live=null, frame=0, samples=0, maxPressure=0, lastType='';
  function intent(target) {
    if (!(target instanceof Element) || target.closest('.bar,.menu,.space-controls,.slot,.notice')) return;
    if (api.tool==='laser') return 'laser';
    if (target.closest(controls)) return;
    if (target.closest('.paper')) return api.tool;
    if (api.tool==='pen'||api.tool==='marker') return 'laser';
  }

  // Safari also exposes stylus contacts as Touch objects. Cancel only their
  // default gesture. In particular, never set touch-action:none on the paper.
  function stylus(e) {
    if (!e.cancelable) return;
    for(const t of e.changedTouches) {
      if(t.touchType==='stylus' && (live || intent(t.target))) { e.preventDefault(); return; }
    }
  }
  for(const name of ['touchstart','touchmove']) document.addEventListener(name,stylus,{capture:true,passive:false});

  function update() {
    frame=0;
    if(!live) return;
    const {tool,path,stroke,tip}=live;
    if(tool==='laser') {
      path.setAttribute('d','M'+stroke.points.map(p=>p[0]+','+p[1]).join(' '));
      const [x,y]=stroke.points.at(-1);
      tip.setAttribute('cx',x); tip.setAttribute('cy',y);
    } else if(tool!=='eraser') path.setAttribute('d',outline(stroke));
  }

  function sample(e) {
    const {rect,stroke,tool,space}=live;
    const raw = e.pressure || stroke.points.at(-1)?.[2] || .5;
    maxPressure=Math.max(maxPressure,raw);
    const unit=tool==='laser'?1:rect.width/columns;
    const x=round(clamp((e.clientX-rect.left)/unit,tool==='laser'?rect.width:columns));
    const y=round(clamp((e.clientY-rect.top)/unit,tool==='laser'?rect.height:space.rows));
    const p=[x,y,round(raw),Math.max(0,Math.round(e.timeStamp-live.start))];
    const prev=stroke.points.at(-1);
    if(prev && prev[0]===x && prev[1]===y) return;
    if(tool==='eraser') {
      const steps=prev ? Math.ceil(Math.hypot(x-prev[0],y-prev[1])/.25) : 1;
      for(let j=1;j<=steps;j++) {
        const pos=prev?[prev[0]+(x-prev[0])*j/steps,prev[1]+(y-prev[1])*j/steps]:p;
        space.strokes.forEach((s,i)=>{
          if(!live.removed.has(i) && touches(s,pos)) {
            live.removed.add(i);
            live.paper.children[i].style.visibility='hidden';
          }
        });
      }
    }
    stroke.points.push(p);
  }
  function finish(e) {
    if (!live || (e?.pointerId!=null && live.id!==e.pointerId)) return;
    if (e?.type==='pointerup') sample(e);
    cancelAnimationFrame(frame); update();
    const {tool,space,stroke,removed,group,id,paper,path}=live;
    live=null;
    if (paper.hasPointerCapture(id)) paper.releasePointerCapture(id);
    if(tool==='laser') {
      group.classList.add('fading');
      setTimeout(()=>group.remove(),1050);
    } else if(tool==='eraser') {
      if(removed.size) api.replace(space,space.strokes.filter((_,i)=>!removed.has(i)));
    } else {
      path.remove();
      api.replace(space,[...space.strokes,stroke]);
    }
    const label=document.getElementById('pencil-data');
    label.textContent=lastType+' · '+stroke.points.length+' points · pression max. '+maxPressure.toFixed(2)+
      ' · '+samples+' échantillons groupés';
  }

  document.addEventListener('pointerdown',e=>{
    if (e.pointerType!=='pen' && !(mouse && e.pointerType==='mouse')) return;
    const tool=intent(e.target);
    if(!tool || live || e.button!==0 || !api.ready) return;
    const paper=tool==='laser'?laser:e.target.closest('.paper');
    if (!paper) return;
    e.preventDefault(); e.stopPropagation();
    const space=tool==='laser'?null:api.space(paper.parentNode.id);
    const stroke={tool,...api.style(),points:[]};
    live={id:e.pointerId,tool,paper,space,stroke,start:e.timeStamp,rect:paper.getBoundingClientRect()};
    lastType=e.pointerType; samples=0; maxPressure=0;
    if(tool==='laser') {
      live.group=svgNode('g');
      live.path=svgNode('path'); live.tip=svgNode('circle',{r:5});
      live.group.append(live.path,live.tip); laser.append(live.group);
    } else if(tool==='eraser') live.removed=new Set();
    else {
      live.path=svgNode('path',{fill:stroke.color,class:tool});
      paper.append(live.path);
    }
    if (e.isTrusted) paper.setPointerCapture(e.pointerId);
    sample(e); update();
  },true);
  document.addEventListener('pointermove',e=>{
    if(live?.id!==e.pointerId) return;
    e.preventDefault(); e.stopPropagation();
    const batch=e.getCoalescedEvents?.() || [];
    samples+=batch.length;
    for (const point of batch) sample(point);
    sample(e);
    if(!frame) frame=requestAnimationFrame(update);
  },{capture:true,passive:false});
  for (const name of ['pointerup','pointercancel','lostpointercapture']) document.addEventListener(name,finish,true);
  function reset() {finish(); laser.replaceChildren();}
  window.addEventListener('blur',reset);
  window.addEventListener('resize',reset);
  window.addEventListener('scroll',reset,{passive:true});
  document.addEventListener('visibilitychange',reset);
  window.visualViewport?.addEventListener('resize',reset);
  return {finish,active:()=>!!live};
}
