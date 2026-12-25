// Format 1. Coordinates and widths are in grid squares, independent of screen pixels.
export const columns = 44;
export const colors = {
  pen: ['#03468F','#82218B','#007355','#FF9797','#17191D'],
  marker: ['#91CDFF','#FFC3EA','#E8C3FF','#7FBA7F','#FFD09B']
};
export const widths = {pen:[.065,.105,.155], marker:[.5,.85,1.3]};

// Both the renderer and backup validation must see exactly the same anchors.
export function authoredBlocks(root) {
  return root.querySelectorAll(':is(.lecture, details.reading) > :is(.block, .onebox[id], .theorem[id], .writing-space:not(.live))');
}

// Grids saved under retired chapter headings belong just before the
// following statement. Only accept a legacy key if that statement remains.
export function formerHeadings(root) {
  if(root.id!=='chapitre6') return [];
  return [
    ['proprietes-integrale','prp-linearite-integrale'],
    ['integration-morceaux','def-continue-par-morceaux'],
    ['integration-derivation','def-primitive']
  ].map(([id,next])=>[id,root.querySelector('#'+next)]).filter(([,target])=>target);
}

// A figure belongs to the chapter source. Only its ink is part of a backup.
export function gridFigure(node) {
  const img=node.querySelector('img[data-grid-box]');
  if(!img) return null;
  const box=img.dataset.gridBox.trim().split(/\s+/).map(Number);
  const [x,y,w,h]=box;
  if(box.length!==4 || !box.every(Number.isFinite) || x<0 || y<0 || w<=0 || h<=0 ||
      x+w>columns || y+h>Number(node.getAttribute('rows') || 10))
    throw Error('Cadre de figure invalide : '+node.id);
  return {img,x,y,w,h,minRows:Math.ceil(y+h)};
}

export function fresh(root) {
  const spaces = [];
  const ids = new Set();
  for (const el of authoredBlocks(root)) {
    if (!el.id || ids.has(el.id)) throw Error('Chaque bloc doit avoir un identifiant unique.');
    ids.add(el.id);
    if (el.matches('.writing-space')) {
      const rows=Number(el.getAttribute('rows') || 10);
      if(!Number.isInteger(rows) || rows<1 || rows>10000) throw Error('Nombre de lignes invalide.');
      spaces.push({id:el.id, rows, strokes:[]});
    }
  }
  return {version:1, lecture:root.id, columns, authored:spaces.map(s=>s.id), spaces};
}

// Never try to match strokes to a new block by position or by similar text.
export function validate(data, root) {
  const template = fresh(root);
  const known = new Set([...authoredBlocks(root)].map(e => e.id));
  for(const [id] of formerHeadings(root)) known.add(id);
  const required = new Set(template.authored);
  const seen = new Set();
  const fail = () => { throw Error('Sauvegarde incompatible ou incomplète. Aucune modification.'); };
  if (data?.version !== 1 || data.columns !== columns || data.lecture !== root.id ||
      !Array.isArray(data.spaces) || !Array.isArray(data.authored)) fail();
  // Older demo backups used a hand-labelled lemma before Quarto numbered it.
  if(data.lecture==='integration-darboux') {
    data={...data,spaces:data.spaces.map(s=>s?.after==='lemme-raffinement'?{...s,after:'lem-raffinement'}:s)};
  }
  // The retired course divider immediately followed this grid. Preserve
  // annotations inserted in that gap, in their original order.
  if(data.lecture==='chapitre6') {
    data={...data,spaces:data.spaces.map(s=>s?.after==='cours-23'?{...s,after:'preuve-modification'}:s)};
  }
  for (const s of data.spaces) {
    if (!s || seen.has(s.id) || !Number.isInteger(s.rows) || s.rows < 1 || s.rows > 10000 ||
        !Array.isArray(s.strokes)) fail();
    if (s.after !== undefined) {
      if (!known.has(s.after) || known.has(s.id) || typeof s.id !== 'string' ||
          !/^live-[a-f0-9]{32}$/.test(s.id)) fail();
    } else if (!required.delete(s.id)) fail();
    seen.add(s.id);
    for (const stroke of s.strokes) {
      if (!stroke || !['pen','marker'].includes(stroke.tool) || !colors[stroke.tool].includes(stroke.color) ||
          !widths[stroke.tool].includes(stroke.width) || !Array.isArray(stroke.points) || !stroke.points.length) fail();
      for (const p of stroke.points) {
        if (!Array.isArray(p) || p.length !== 4 || !p.every(Number.isFinite) || p[0]<0 || p[0]>columns ||
            p[1]<0 || p[1]>s.rows || p[2]<0 || p[2]>1 || p[3]<0) fail();
      }
    }
  }
  if(data.authored.some(id=>!seen.has(id) || !template.authored.includes(id))) fail();
  // A grid saved before a figure was added may be too short. Extend it
  // downwards without changing any saved coordinates.
  const spaces=data.spaces.map(s=>{
    if(s.after!==undefined) return s;
    const figure=gridFigure(root.querySelector('#'+CSS.escape(s.id)));
    return figure && s.rows<figure.minRows ? {...s,rows:figure.minRows} : s;
  });
  // Adding a new authored space to a later build should keep existing work.
  return {...template,spaces:[...spaces,...template.spaces.filter(s=>required.has(s.id))]};
}

export function openStorage() {
  return new Promise((resolve,reject) => {
    const req = indexedDB.open('annotate-lectures',1);
    req.onupgradeneeded = () => req.result.createObjectStore('documents');
    req.onerror = req.onblocked = () => reject(Error('Stockage local indisponible.'));
    req.onsuccess = () => resolve(req.result);
  });
}

export function read(db,id) {
  return new Promise((resolve,reject) => {
    const req = db.transaction('documents').objectStore('documents').get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Compare revisions inside the transaction so a stale tab cannot overwrite another one.
export function save(db,data,previous) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction('documents','readwrite');
    const store = tx.objectStore('documents');
    const req = store.get(data.lecture);
    tx.oncomplete = () => resolve(previous+1);
    tx.onabort = () => reject(Error('Échec de sauvegarde. Exportez votre travail.'));
    req.onsuccess = () => {
      if ((req.result?.revision ?? 0) !== previous) {
        reject(Error('Autre session détectée. Exportez votre travail avant de recharger.'));
        tx.abort();
      } else store.put({revision:previous+1,data},data.lecture);
    };
  });
}

export function download(data) {
  const date = new Date().toISOString();
  const blob = new Blob([JSON.stringify({...data,exportedAt:date})], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = data.lecture + '-' + date.replace(/[:.]/g,'-') + '.annotate.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href),60000);
}
