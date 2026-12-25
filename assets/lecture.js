import './figure.js';
import {columns, authoredBlocks, formerHeadings, gridFigure, fresh, validate, openStorage, read, save, download} from './storage.js';
import {input, svgNode, paint} from './ink.js';
import {toolbar,keepPosition} from './toolbar.js';

const root=document.querySelector('.lecture');
const byId=id=>document.getElementById(id);
const ui=toolbar();
const authored=authoredBlocks(root);

// Open the enclosing reading before the browser follows a reference, even
// for a repeated click on the same fragment or a link into a saved grid.
function reveal(hash) {
  if(!hash) return;
  let target;
  try { target=byId(decodeURIComponent(hash.slice(1))); } catch { return; }
  for(let el=target?.closest('details.reading'); el; el=el.parentElement.closest('details.reading')) {
    el.open=true;
  }
  return target;
}
root.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if(link) reveal(link.hash);
});
function followFragment() {
  reveal(location.hash)?.scrollIntoView();
}
window.addEventListener('hashchange',followFragment);
let data=fresh(root), db, revision=0, ready=false, pending=null, saving=false;
let insertMode=false;
const past=[], future=[];
const space=id=>data.spaces.find(s=>s.id===id);
const status=text=>byId('save-status').textContent=text;

function warn(text) {
  status(text);
  ui.buttons.more.classList.add('warning');
  ui.message(text,true);
}

// Do not block handwriting on disk. If writes overlap, keep the newest complete snapshot.
async function persist() {
  if(!db) return;
  pending=data;
  if(saving) return;
  saving=true;
  status('Enregistrement…');
  try {
    while(pending) {
      const current=pending;
      pending=null;
      revision=await save(db,current,revision);
    }
    status('Enregistré sur cet appareil');
  } catch(error) {
    db=null;
    warn(error.message);
  } finally { saving=false; }
}

function historyButtons() {
  ui.buttons.undo.disabled=!past.length;
  ui.buttons.redo.disabled=!future.length;
}
function apply(next, record=true) {
  ink.clearSelection();
  if(record) {
    past.push(data);
    if(past.length>120) past.shift();
    future.length=0;
  }
  const old=data;
  data=next;
  // Share immutable strokes across snapshots. A pen-up appends only one SVG path.
  const layout=old.spaces.length!==data.spaces.length || data.spaces.some((s,i)=>
    s.id!==old.spaces[i].id || s.after!==old.spaces[i].after);
  if(layout) arrange();
  else data.spaces.forEach((s,i)=>{ if(s!==old.spaces[i]) render(s,old.spaces[i]); });
  historyButtons();
  persist();
}

function change(s,properties) {
  apply({...data,spaces:data.spaces.map(item=>item===s?{...s,...properties}:item)});
}
function travel(from,to) {
  if(!from.length || ink.active()) return;
  to.push(data);
  apply(from.pop(),false);
}
ui.buttons.undo.onclick=()=>travel(past,future);
ui.buttons.redo.onclick=()=>travel(future,past);
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='z') {
    e.preventDefault();
    if(e.shiftKey) travel(future,past); else travel(past,future);
  }
  if(e.key==='Escape') insertion(false);
});

function appendButton(container,label,text,action) {
  const b=document.createElement('button');
  b.type='button'; b.title=label; b.setAttribute('aria-label',label);
  b.textContent=text; b.onclick=action; container.append(b);
  return b;
}

function render(s,prev) {
  const node=byId(s.id);
  let paper=node.querySelector('.paper');
  if(!paper) {
    paper=svgNode('svg',{class:'paper',role:'img','aria-label':'Espace d’écriture quadrillé',preserveAspectRatio:'none'});
    const figure=gridFigure(node);
    if(figure) {
      // Percentage margins, including margin-top, resolve against grid width.
      // All four measurements therefore stay fixed when rows are added.
      const {img,x,y,w,h,minRows}=figure;
      const percent=n=>100*n/columns+'%';
      Object.assign(img.style,{left:percent(x),marginTop:percent(y),width:percent(w),aspectRatio:w+' / '+h});
      node.dataset.minRows=minRows;
    }
    const controls=document.createElement('div');
    controls.className='space-controls';
    appendButton(controls,'Retirer quatre lignes vides','−',()=>resize(s.id,-4));
    appendButton(controls,'Ajouter quatre lignes','+',()=>resize(s.id,4));
    node.append(paper,controls);
  }
  paper.setAttribute('viewBox','0 0 '+columns+' '+s.rows);
  paper.style.aspectRatio=columns+' / '+s.rows;
  node.style.backgroundSize=100/columns+'% '+100/s.rows+'%';
  node.querySelector('button').disabled=s.rows<=Math.max(4,Number(node.dataset.minRows || 0));
  if(prev?.strokes===s.strokes) return;
  if(prev && s.strokes.length===prev.strokes.length+1 && s.strokes.slice(0,-1).every((v,i)=>v===prev.strokes[i])) {
    paper.append(paint(s.strokes.at(-1)));
  } else if(prev && s.strokes.length===prev.strokes.length) {
    // Moving or recoloring a selection leaves the other paths untouched.
    s.strokes.forEach((stroke,i)=>{
      if(stroke!==prev.strokes[i]) paper.children[i].replaceWith(paint(stroke));
    });
  } else paper.replaceChildren(...s.strokes.map(paint));
}

function resize(id,amount) {
  if(ink.active()) return;
  const s=space(id), rows=Math.max(4,Math.min(10000,s.rows+amount));
  if(rows<Number(byId(id).dataset.minRows || 0)) {
    ui.message('Impossible de retirer ces lignes sans couper la figure.');
    return;
  }
  if(rows<s.rows && s.strokes.some(stroke=>stroke.points.some(p=>p[1]+stroke.width>rows))) {
    ui.message('Impossible de retirer ces lignes sans couper un trait.');
    return;
  }
  if(rows!==s.rows) change(s,{rows});
}

function insertion(active) {
  insertMode=active;
  root.classList.toggle('inserting',active);
  ui.buttons.insert.setAttribute('aria-pressed',String(active));
}

function insert(anchor,preceding) {
  if(ink.active()) return;
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  const id='live-'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const spaces=data.spaces.slice();
  const index=preceding?spaces.findIndex(s=>s.id===preceding)+1:0;
  spaces.splice(index,0,{id,after:anchor,rows:10,strokes:[]});
  insertion(false);
  apply({...data,spaces});
}
function slot(node,anchor,preceding) {
  const div=document.createElement('div');
  div.className='slot';
  appendButton(div,'Insérer ici','+',()=>insert(anchor,preceding));
  node.after(div);
  return div;
}
function arrange() {
  // All insertion handles take zero layout space. Rebuild only the live nodes.
  root.querySelectorAll('.slot, .writing-space.live').forEach(el=>el.remove());
  function showLive(s,place) {
    const el=document.createElement('div');
    el.id=s.id; el.className='writing-space live';
    place(el);
    render(s);
    return slot(el,s.after,s.id);
  }
  for(const node of authored) {
    if(node.classList.contains('writing-space')) render(space(node.id));
    let cursor=slot(node,node.id,null);
    for(const s of data.spaces.filter(s=>s.after===node.id)) {
      cursor=showLive(s,el=>cursor.after(el));
    }
  }
  for(const [id,next] of formerHeadings(root)) {
    for(const s of data.spaces.filter(s=>s.after===id)) showLive(s,el=>next.before(el));
  }
}

const ink=input({
  get ready(){return ready;}, get tool(){return ui.tool;}, style:ui.style, space,
  replace:(s,strokes)=>change(s,{strokes})
});
ui.buttons.insert.onclick=()=>insertion(!insertMode);
byId('notes').onclick=e=>{
  keepPosition(()=>root.classList.toggle('show-notes'));
  const show=root.classList.contains('show-notes');
  e.currentTarget.setAttribute('aria-pressed',String(show));
  e.currentTarget.textContent=show?'Masquer les notes':'Afficher les notes';
  ui.menu.hidden=true;
};
byId('backup').onclick=()=>{
  ink.finish();
  download(data);
  ui.menu.hidden=true;
};
byId('restore').onclick=()=>byId('file').click();
byId('file').onchange=async e=>{
  const file=e.target.files[0];
  e.target.value='';
  ui.menu.hidden=true;
  if(!file || !ready) return;
  try {
    const imported=validate(JSON.parse(await file.text()),root);
    if(!confirm('Remplacer les annotations actuelles par cette sauvegarde ? Vous pourrez annuler cette opération.')) return;
    ink.finish();
    apply(imported);
    ui.message('Sauvegarde importée.');
  } catch {
    ui.message('Fichier invalide ou incompatible avec ce chapitre. Rien n’a été remplacé.');
  }
};

if('serviceWorker' in navigator && location.protocol!=='file:') {
  navigator.serviceWorker.register('./sw.js')
    .then(()=>navigator.serviceWorker.ready)
    .then(()=>byId('offline').textContent='Cours disponible hors connexion')
    .catch(()=>byId('offline').textContent='Cache hors connexion indisponible');
}

async function start() {
  ui.buttons.insert.disabled=byId('backup').disabled=byId('restore').disabled=true;
  historyButtons();
  try {
    db=await openStorage();
    const saved=await read(db,root.id);
    if(saved) {
      revision=saved.revision;
      try {data=validate(saved.data,root);}
      catch {
        byId('backup').disabled=false;
        byId('backup').onclick=()=>download(saved.data);
        warn('Le chapitre a changé. Exportez les anciennes annotations avant de rétablir les identifiants.');
        return;
      }
    }
    status('Sauvegarde locale activée');
  } catch {
    db=null;
    warn('Stockage local indisponible. Exportez avant de quitter.');
  }
  arrange();
  insertion(false);
  ui.buttons.insert.disabled=byId('backup').disabled=byId('restore').disabled=false;
  ready=true;
  root.dataset.ready='true';
  followFragment();
}
start();
