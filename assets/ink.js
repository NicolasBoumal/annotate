import {getStroke} from './vendor/freehand.js';
import {lasso} from './lasso.js';
import {columns} from './storage.js';

const ns = 'http://www.w3.org/2000/svg';
const clamp = (x,max) => Math.min(max,Math.max(0,x));
const round = value => Math.round(value*1000)/1000;

export function svgNode(name, attrs={}) {
  const node=document.createElementNS(ns,name);
  for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  return node;
}

// Smooth a copy only. A light, symmetric filter reduces sample jitter without
// delaying the tip. Leave endpoints and the larger turns in symbols intact.
function penSamples(points) {
  let clean=points;
  for(let pass=0;pass<3;pass++) {
    clean=clean.map((p,i)=>{
      if(!i || i===clean.length-1) return p;
      const a=clean[i-1], b=clean[i+1];
      const dx=(a[0]+b[0]-2*p[0])/4, dy=(a[1]+b[1]-2*p[1])/4;
      // Reduce corrections above .04 squares and when samples are far
      // apart. Otherwise a sparsely sampled loop shrinks on each pass.
      const span2=(b[0]-a[0])**2+(b[1]-a[1])**2;
      const weight=1/(1+(dx*dx+dy*dy)/(.04**2)+(span2/(.4**2))**2);
      return [p[0]+weight*dx,p[1]+weight*dy,(a[2]+2*p[2]+b[2])/4];
    });
  }

  // Fast sweeps spread brief pressure variations over long visible distances.
  // Filter only the width, with no extra smoothing below 15 squares/second.
  let pressure=clean[0][2];
  for(let i=1;i<clean.length;i++) {
    const [x,y,p]=clean[i], prev=clean[i-1];
    const dt=Math.max(1,points[i][3]-points[i-1][3]);
    const speed=1000*Math.hypot(x-prev[0],y-prev[1])/dt;
    const smoothingMs=45*clamp((speed-15)/35,1);
    pressure+=(p-pressure)*dt/(dt+smoothingMs);
    clean[i]=[x,y,pressure];
  }

  // Interpolate fast movements before measuring the outline. Average adjacent
  // directions on curves, but let each side of a sharp corner keep its tangent.
  const dense=[clean[0]];
  const edges=clean.slice(1).map(([x,y],i)=>{
    const dx=x-clean[i][0], dy=y-clean[i][1], length=Math.hypot(dx,dy);
    return [dx/(length||1),dy/(length||1),length];
  });
  function tangent(edge,adjacent,endpoint) {
    // For turns over 60 degrees, retain the corner. Limit the influence
    // of a short sample on a much longer neighbouring segment.
    if(!adjacent || edge[0]*adjacent[0]+edge[1]*adjacent[1]<.5) return edge;
    const w=(endpoint ? -.5 : .5)*Math.min(1,adjacent[2]/edge[2],1/edge[2]);
    return [edge[0]+w*(adjacent[0]-edge[0]),edge[1]+w*(adjacent[1]-edge[1])];
  }
  for(let i=0;i<edges.length;i++) {
    const edge=edges[i], length=edge[2], a=clean[i], b=clean[i+1];
    // Sample a cubic Hermite segment, bounding work for unusually large gaps.
    const count=Math.min(64,Math.ceil(length/.08));
    if(count>1) {
      const prev=edges[i-1], next=edges[i+1];
      const start=tangent(edge,prev??next,!prev), end=tangent(edge,next??prev,!next);
      for(let j=1;j<count;j++) {
        const t=j/count, u=1-t, mix=t*t*(3-2*t);
        const coord=k=>a[k]+mix*(b[k]-a[k])+length*u*t*(u*start[k]-t*end[k]);
        dense.push([coord(0),coord(1),u*a[2]+t*b[2]]);
      }
    }
    dense.push(b);
  }
  return dense;
}

// One closed quadratic spline through the midpoints of the outline edges.
function smoothRing(ring) {
  // Round the controls before computing midpoints. With SVG's reflected T
  // controls, rounding each midpoint independently accumulates a visible ripple.
  const grid=ring.map(([x,y])=>[Math.round(x*1000/32),Math.round(y*1000/32)]);
  const mids=grid.map(([x,y],i)=>{
    const next=grid[(i+1)%grid.length];
    return (x+next[0])/2000+','+(y+next[1])/2000;
  });
  return 'M'+mids.at(-1)+' Q'+grid[0][0]/1000+','+grid[0][1]/1000+' '+mids[0]+' T'+mids.slice(1).join(' ')+'Z';
}

function outline(stroke) {
  const pen=stroke.tool==='pen';
  if(stroke.points.length===1) {
    const [[x,y,p]]=stroke.points;
    const r=round(stroke.width*(pen ? .5+.2*(p-.5) : .5));
    const arc='a'+r+','+r+' 0 1 0 ';
    return 'M'+round(x-r)+','+y+arc+2*r+',0'+arc+(-2*r)+',0Z';
  }
  const points=pen?penSamples(stroke.points):stroke.points;
  const ring=getStroke(points.map(([x,y,p])=>[x*32,y*32,p]),{
    size:stroke.width*32, thinning:pen ? .2 : 0, simulatePressure:false,
    smoothing:pen ? .45 : .6, streamline:pen ? .24 : .4, last:true
  });
  return smoothRing(ring);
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
  const selection=lasso(api,touches);
  const mouse = new URLSearchParams(location.search).get('mouse')==='1';
  const laser = svgNode('svg',{class:'laser','aria-hidden':'true'});
  document.body.append(laser);
  let live=null, frame=0, samples=0, maxPressure=0, lastType='';
  function intent(target) {
    if (!(target instanceof Element) || target.closest('.bar,.menu,.space-controls,.slot,.notice,.selection-menu')) return;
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
    } else if(tool==='lasso') selection.preview(stroke.points);
    else if(tool!=='eraser') path.setAttribute('d',outline(stroke));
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
    } else if(tool==='lasso') selection.finish(stroke.points,e);
    else if(tool==='eraser') {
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
    if(!tool && !live && !e.target.closest('.selection-menu,.bar')) selection.clear();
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
    else if(tool!=='lasso') {
      live.path=svgNode('path',{fill:stroke.color,class:tool});
      paper.append(live.path);
    }
    if (e.isTrusted) paper.setPointerCapture(e.pointerId);
    sample(e);
    if(tool==='lasso') selection.begin(live);
    update();
  },true);
  document.addEventListener('pointermove',e=>{
    if(live?.id!==e.pointerId) return;
    e.preventDefault(); e.stopPropagation();
    const batch=e.getCoalescedEvents?.() || [];
    samples+=batch.length;
    // The parent event summarizes the batch. Adding both can introduce a
    // short backwards segment if the browser rounds the parent coordinates.
    if (batch.length) {
      for (const point of batch) sample(point);
    } else sample(e);
    if(!frame) frame=requestAnimationFrame(update);
  },{capture:true,passive:false});
  for (const name of ['pointerup','pointercancel','lostpointercapture']) document.addEventListener(name,finish,true);
  function reset() {finish(); laser.replaceChildren();}
  window.addEventListener('blur',reset);
  window.addEventListener('resize',reset);
  window.addEventListener('scroll',reset,{passive:true});
  document.addEventListener('visibilitychange',reset);
  window.visualViewport?.addEventListener('resize',reset);
  function clearSelection() {
    selection.clear();
    if(live?.tool==='lasso') finish();
  }
  document.querySelector('.bar').addEventListener('toolchange',clearSelection);
  document.addEventListener('keydown',e=>{if(e.key==='Escape') clearSelection();});
  return {finish,active:()=>!!live,clearSelection};
}
