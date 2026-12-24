import {colors,widths} from './storage.js';
const icons={
  pen:'M4 20l5-1L21 7l-4-4L5 15z M5 15l4 4 M14 6l4 4',
  marker:'M3 19l4-4 3 3-2 2H3z M6 14l4 4 3-1 8-9-5-5-9 8z M9 10l5 5',
  eraser:'M12 20H7l-5-5L14 3a2 2 0 0 1 3 0l5 5-10 12z M7 10l8 7 M12 20h10',
  lasso:'M8 16C4 15 2 12 3 9C4 4 11 2 17 4C23 6 23 13 17 16C14 17 11 17 9 16C5 14 4 18 7 19C10 20 12 17 10 16C8 15 6 20 13 22',
  laser:'M3 21l9-9 M16 8l1-1 M12 6l-2-2 M18 3V1 M20 11l2 1 M21 6l2-1 M15 13v3 M4 17l3 3',
  undo:'M9 5l-6 6 6 6 M3 11h11a6 6 0 0 1 6 6v2',
  redo:'M15 5l6 6-6 6 M21 11H10a6 6 0 0 0-6 6v2',
  insert:'M3 4h18 M3 20h18 M7 12h10 M12 7v10',
  fullscreen:'M9 4H4v5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  exitFullscreen:'M4 9h5V4 M15 4v5h5 M20 15h-5v5 M9 20v-5H4',
  more:'M5 12h.2 M12 12h.2 M19 12h.2'
};
const names={pen:'Stylo',marker:'Surligneur',eraser:'Gomme par trait',lasso:'Lasso',laser:'Laser',undo:'Annuler',redo:'Rétablir',insert:'Insérer un espace',fullscreen:'Plein écran',exitFullscreen:'Quitter le plein écran',more:'Options'};
const tools=['pen','marker','eraser','lasso','laser'];
export const labels={pen:['Bleu','Violet','Vert','Rose','Noir'],marker:['Bleu','Rose','Violet','Vert','Jaune']};

function button(name) {
  const b=document.createElement('button');
  b.type='button'; b.id=name; b.title=names[name]; b.setAttribute('aria-label',names[name]);
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
  return b;
}
function fullscreenControl(button, message) {
  const root=document.documentElement;
  const enter=root.requestFullscreen ?? root.webkitRequestFullscreen;
  const exit=document.exitFullscreen ?? document.webkitExitFullscreen;
  const enabled=document.fullscreenEnabled ?? document.webkitFullscreenEnabled;
  if (!enter || !exit || enabled===false) {
    button.hidden=true;
    return;
  }
  const active=()=>Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  function sync() {
    const key=active()?'exitFullscreen':'fullscreen';
    button.title=names[key];
    button.setAttribute('aria-label',names[key]);
    button.querySelector('path').setAttribute('d',icons[key]);
  }
  // Also reflect exits via the browser, keyboard or an iPad gesture.
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('webkitfullscreenchange',sync);
  button.onclick=async ()=>{
    try {
      if(active()) await exit.call(document);
      else await enter.call(root);
    } catch {
      message('Le navigateur a refusé le changement de mode plein écran.');
    }
    sync();
  };
  sync();
}

const placementKey='annotate.toolbar';
function placement() {
  try { return localStorage.getItem(placementKey)==='top'?'top':'left'; }
  catch { return 'left'; }
}

// Edges in client coordinates, including when the visual viewport is zoomed.
export function toolEdges() {
  const box=document.querySelector('.bar').getBoundingClientRect();
  const view=window.visualViewport;
  return document.body.dataset.toolbar==='left'
    ? {left:box.right,top:view?.offsetTop||0}
    : {left:view?.offsetLeft||0,top:box.bottom};
}

// Switching sides reflows the whole chapter. Anchor the first visible block
// relative to the unobstructed viewport, just as when revealing long proofs.
export function keepPosition(update) {
  const top=toolEdges().top;
  const anchor=[...document.querySelectorAll('.lecture :is(.block, .theorem, .onebox, .writing-space, .reading > summary)')]
    .find(el=>el.getBoundingClientRect().bottom>top);
  const before=anchor?.getBoundingClientRect().top;
  const preserve=anchor && before<innerHeight && window.scrollY>0;
  update();
  if(preserve) window.scrollBy(0,anchor.getBoundingClientRect().top-before+top-toolEdges().top);
}

function pinTools(bar,notice) {
  const layer=document.createElement('div');
  layer.className='screen-tools';
  layer.append(bar,notice);
  document.body.prepend(layer);

  const toggle=bar.querySelector('#placement');
  function reserve() {
    const left=document.body.dataset.toolbar==='left';
    document.body.style.setProperty('--bar-height',(left?0:bar.offsetHeight)+'px');
    document.body.style.setProperty('--bar-width',(left?bar.offsetWidth:0)+'px');
  }
  function dock(side) {
    document.body.dataset.toolbar=side;
    toggle.textContent=side==='left'?'Placer la barre en haut':'Placer la barre à gauche';
    reserve();
  }
  dock(placement());
  new ResizeObserver(reserve).observe(bar);
  toggle.onclick=()=>{
    bar.querySelector('.menu').hidden=true;
    const side=document.body.dataset.toolbar==='left'?'top':'left';
    keepPosition(()=>dock(side));
    try { localStorage.setItem(placementKey,side); }
    catch { /* The switch still works when browser storage is disabled. */ }
    bar.querySelector('#more').focus({preventScroll:true});
  };

  // Fixed positioning follows the layout viewport. During pinch zoom, the
  // visible viewport can move inside it even when the document doesn't scroll.
  const view=window.visualViewport;
  if (!view) return;
  function place() {
    const {offsetLeft:x,offsetTop:y,width,height,scale}=view;
    if (!scale || !width || !height) return;
    layer.style.width=width*scale+'px';
    layer.style.height=height*scale+'px';
    layer.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+(1/scale)+')';
  }
  view.addEventListener('scroll',place);
  view.addEventListener('resize',place);
  window.addEventListener('pageshow',place);
  place();
}

export function toolbar() {
  const bar=document.createElement('nav');
  bar.className='bar';
  bar.setAttribute('aria-label','Outils du cours');
  const buttons={};
  function group(...names) {
    const wrap=document.createElement('div');
    wrap.className='group';
    for(const name of names) {
      buttons[name]=button(name);
      wrap.append(buttons[name]);
    }
    bar.append(wrap);
    return wrap;
  }
  group('undo','redo');
  group(...tools);
  const palette=group(), nibs=group();
  group('insert','fullscreen','more');
  const menu=document.createElement('div');
  menu.className='menu'; menu.hidden=true;
  menu.innerHTML='<button id="placement"></button><hr>'+
    '<button id="backup">Exporter une sauvegarde</button>'+
    '<button id="restore">Importer une sauvegarde…</button>'+
    '<input type="file" id="file" accept=".json,application/json" hidden>'+
    '<button id="notes" aria-pressed="false">Afficher les notes</button>'+
    '<small>Les notes sont visibles en recopie d’écran.</small>'+
    '<hr><small id="save-status">Ouverture…</small><small id="offline">En ligne uniquement</small>'+
    '<details><summary>Diagnostic du stylet</summary><small id="pencil-data">Tracer un trait pour tester.</small></details>';
  bar.append(menu);
  buttons.more.onclick=()=>{ menu.hidden=!menu.hidden; };
  document.addEventListener('pointerdown',e=>{
    if(!menu.contains(e.target) && !buttons.more.contains(e.target)) menu.hidden=true;
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape') menu.hidden=true;});
  let tool='pen', lastInk='pen';
  const choices={pen:{color:0,size:1},marker:{color:0,size:1}};
  function switchTool(type) {
    if(tool!==type) bar.dispatchEvent(new Event('toolchange'));
    tool=type;
    if(type==='pen'||type==='marker') lastInk=type;
    document.body.dataset.tool=type;
    for(const key of tools) buttons[key].setAttribute('aria-pressed',String(tool===key));
    const prefs=choices[lastInk];
    function options(container,values,kind,describe,style) {
      container.replaceChildren(...values.map((v,i)=>{
        const b=document.createElement('button');
        b.title=describe(i); b.setAttribute('aria-label',b.title);
        b.setAttribute('aria-pressed',String(prefs[kind]===i && tool===lastInk));
        b.className=kind;
        const sample=document.createElement('span');
        style(sample,v,i); b.append(sample);
        b.onclick=()=>{prefs[kind]=i; switchTool(lastInk);};
        return b;
      }));
    }
    options(palette,colors[lastInk],'color',i=>labels[lastInk][i],(s,v)=>s.style.backgroundColor=v);
    options(nibs,widths[lastInk],'size',i=>['Fin','Moyen','Épais'][i],(s,v,i)=>s.style.width=(4+i*3)+'px');
  }
  for(const key of tools) buttons[key].onclick=()=>switchTool(key);
  switchTool(tool);
  const notice=document.createElement('div');
  notice.className='notice'; notice.setAttribute('role','status'); notice.hidden=true;
  fullscreenControl(buttons.fullscreen,message);
  pinTools(bar,notice);
  let timer;
  function message(text,sticky=false) {
    clearTimeout(timer);
    notice.textContent=text; notice.hidden=false;
    if(!sticky) timer=setTimeout(()=>notice.hidden=true,3500);
    notice.onclick=()=>notice.hidden=true;
  }
  return {buttons,menu,message,get tool(){return tool;},style(){
    const pref=choices[lastInk];
    return {color:colors[lastInk][pref.color],width:widths[lastInk][pref.size]};
  }};
}
