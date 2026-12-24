import {columns, colors} from './storage.js';
import {labels,toolEdges} from './toolbar.js';

// Test the painted outline, including the sides of thick strokes and curves
// between Pencil samples. Only rasterize overlapping boxes, on release. Tiling
// keeps memory bounded even on a very tall grid or at high browser zoom.
function hits(loop, paths) {
  const box=loop.getBBox(), result=new Set();
  const clip=new Path2D();
  for(const p of Array.from(loop.points)) clip.lineTo(p.x,p.y);
  clip.closePath();
  const tile=document.createElement('canvas'), size=256, scale=48;
  tile.width=tile.height=size;
  const ctx=tile.getContext('2d',{willReadFrequently:true});
  function overlaps(path) {
    const b=path.getBBox();
    const left=Math.max(b.x,box.x), right=Math.min(b.x+b.width,box.x+box.width);
    const top=Math.max(b.y,box.y), bottom=Math.min(b.y+b.height,box.y+box.height);
    if(right<=left || bottom<=top) return false;
    if(loop.isPointInFill(path.getPointAtLength(0)) || path.isPointInFill(loop.points[0])) return true;
    const ink=new Path2D(path.getAttribute('d'));
    const w=Math.ceil((right-left)*scale), h=Math.ceil((bottom-top)*scale);
    for(let y=0;y<h;y+=size) for(let x=0;x<w;x+=size) {
      ctx.clearRect(0,0,size,size);
      ctx.save();
      ctx.setTransform(scale,0,0,scale,-left*scale-x,-top*scale-y);
      ctx.clip(clip,'evenodd');
      ctx.fill(ink);
      ctx.restore();
      const {data}=ctx.getImageData(0,0,Math.min(w-x,size),Math.min(h-y,size));
      for(let i=3;i<data.length;i+=4) if(data[i]) return true;
    }
    return false;
  }
  paths.forEach((path,i)=>{if(overlaps(path)) result.add(i);});
  return result;
}

function quickMenu() {
  const layer=document.querySelector('.screen-tools');
  const menu=document.createElement('div');
  menu.className='selection-menu';
  menu.hidden=true;
  layer.append(menu);
  const hide=()=>menu.hidden=true;
  for(const target of [window,window.visualViewport]) target?.addEventListener('scroll',hide);
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)) hide();},true);

  function show(e,tools,paths,recolor,remove) {
    menu.replaceChildren();
    for(const tool of tools) {
      const row=document.createElement('div');
      const name=tool==='pen'?'Stylo':'Surligneur';
      row.textContent=name;
      colors[tool].forEach((color,i)=>{
        const b=document.createElement('button');
        b.title=name+' · '+labels[tool][i];
        b.setAttribute('aria-label',b.title);
        b.style.setProperty('--swatch',color);
        b.onclick=()=>recolor(tool,color);
        row.append(b);
      });
      menu.append(row);
    }
    const del=document.createElement('button');
    del.textContent='Supprimer';
    del.onclick=remove;
    menu.append(del);
    menu.hidden=false;
    const rect=layer.getBoundingClientRect(), scale=window.visualViewport?.scale||1;
    const x=(e.clientX-rect.left)*scale, y=(e.clientY-rect.top)*scale;
    const edges=toolEdges();
    const top=(edges.top-rect.top)*scale+6, left=(edges.left-rect.left)*scale+6;
    // Prefer a gap above or below the selected ink. For very tall
    // selections keep the actions close to the tap.
    let first=y, last=y;
    for(const path of paths) {
      const r=path.getBoundingClientRect();
      first=Math.min(first,(r.top-rect.top)*scale);
      last=Math.max(last,(r.bottom-rect.top)*scale);
    }
    const above=Math.max(first,y-90)-menu.offsetHeight-16;
    const below=Math.min(last,y+90)+16;
    menu.style.left=Math.max(left,Math.min(x-menu.offsetWidth/2,layer.clientWidth-menu.offsetWidth-6))+'px';
    menu.style.top=Math.max(top,Math.min(above>=top?above:below,layer.clientHeight-menu.offsetHeight-6))+'px';
  }
  return {show,hide};
}

export function lasso(api,touches) {
  const menu=quickMenu();
  const loop=document.createElementNS('http://www.w3.org/2000/svg','polygon');
  loop.setAttribute('class','lasso-loop');
  loop.setAttribute('fill-rule','evenodd');
  let active=null, gesture=null;

  function clear() {
    menu.hide();
    loop.remove();
    loop.removeAttribute('transform');
    for(const path of active?.paths||[]) {
      path.classList.remove('selected');
      path.removeAttribute('transform');
    }
    active=gesture=null;
  }

  function trace(paper,points) {
    loop.setAttribute('points',points.map(([x,y])=>x+','+y).join(' '));
    if(!loop.isConnected) paper.append(loop);
  }

  function select(space,paper,points,indices) {
    if(!indices.size) return clear();
    const paths=[];
    let left=columns, right=0, top=space.rows, bottom=0;
    for(const i of indices) {
      const path=paper.children[i];
      // Keep both the visible ink and the stored samples on the grid.
      // An existing edge stroke can already extend a little off the paper.
      const b=path.getBBox();
      left=Math.min(left,Math.max(0,b.x));
      right=Math.max(right,Math.min(columns,b.x+b.width));
      top=Math.min(top,Math.max(0,b.y));
      bottom=Math.max(bottom,Math.min(space.rows,b.y+b.height));
      path.classList.add('selected');
      paths.push(path);
      for(const [x,y] of space.strokes[i].points) {
        left=Math.min(left,x); right=Math.max(right,x);
        top=Math.min(top,y); bottom=Math.max(bottom,y);
      }
    }
    trace(paper,points);
    active={space,paper,points,indices,paths,left,right,top,bottom};
  }

  // The document owns undo and storage. Apply each edit once, then bind
  // the selection to the freshly rendered paths so another drag is possible.
  function commit(strokes,points) {
    const {space,paper,indices}=active;
    api.replace(space,strokes);
    if(points) select(api.space(space.id),paper,points,indices);
  }
  function recolor(tool,color) {
    const {space,indices,points}=active;
    const match=(s,i)=>indices.has(i) && s.tool===tool && s.color!==color;
    menu.hide();
    if(space.strokes.some(match)) commit(space.strokes.map((s,i)=>match(s,i)?{...s,color}:s),points);
  }
  function remove() {
    commit(active.space.strokes.filter((_,i)=>!active.indices.has(i)));
  }

  function begin({paper,space,rect,stroke}) {
    const p=stroke.points[0];
    const point=new DOMPoint(p[0],p[1]);
    const grab=active?.paper===paper && (loop.isPointInFill(point) ||
      active.paths.some(path=>path.isPointInFill(point)) ||
      [...active.indices].some(i=>touches(space.strokes[i],p)));
    if(!grab) clear();
    gesture={paper,space,grab,threshold:5*columns/rect.width/(window.visualViewport?.scale||1),dx:0,dy:0};
  }

  function preview(points) {
    if(!gesture) return;
    if(!gesture.grab) return trace(gesture.paper,points);
    const [x,y]=points.at(-1), [a,b]=points[0];
    if(!gesture.moved && Math.hypot(x-a,y-b)<gesture.threshold) return;
    gesture.moved=true;
    const {left,right,top,bottom,space,paths}=active;
    gesture.dx=Math.max(-left,Math.min(columns-right,x-a));
    gesture.dy=Math.max(-top,Math.min(space.rows-bottom,y-b));
    for(const path of [...paths,loop]) path.setAttribute('transform','translate('+gesture.dx+' '+gesture.dy+')');
  }

  function finish(points,e) {
    if(!gesture || e?.type!=='pointerup') return clear();
    const {paper,space,grab,moved,dx,dy}=gesture;
    gesture=null;
    if(!grab) {
      if(points.length<3) return clear();
      const indices=hits(loop,paper.querySelectorAll('path'));
      return select(space,paper,points,indices);
    }
    const {indices}=active;
    if(!moved) {
      const tools=new Set([...indices].map(i=>space.strokes[i].tool));
      return menu.show(e,tools,active.paths,recolor,remove);
    }
    if(!dx && !dy) return;
    const shift=([x,y,...rest])=>[Math.round((x+dx)*1000)/1000,Math.round((y+dy)*1000)/1000,...rest];
    commit(space.strokes.map((s,i)=>indices.has(i)?{...s,points:s.points.map(shift)}:s),active.points.map(shift));
  }
  return {begin,preview,finish,clear};
}
