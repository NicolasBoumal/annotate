import {colors,widths} from './storage.js';
const icons={
  pen:'M4 20l5-1L21 7l-4-4L5 15z M5 15l4 4 M14 6l4 4',
  marker:'M3 19l4-4 3 3-2 2H3z M6 14l4 4 3-1 8-9-5-5-9 8z M9 10l5 5',
  eraser:'M12 20H7l-5-5L14 3a2 2 0 0 1 3 0l5 5-10 12z M7 10l8 7 M12 20h10',
  laser:'M3 21l9-9 M16 8l1-1 M12 6l-2-2 M18 3V1 M20 11l2 1 M21 6l2-1 M15 13v3 M4 17l3 3',
  undo:'M9 5l-6 6 6 6 M3 11h11a6 6 0 0 1 6 6v2',
  redo:'M15 5l6 6-6 6 M21 11H10a6 6 0 0 0-6 6v2',
  insert:'M3 4h18 M3 20h18 M7 12h10 M12 7v10',
  more:'M5 12h.2 M12 12h.2 M19 12h.2'
};
const names={pen:'Stylo',marker:'Surligneur',eraser:'Gomme par trait',laser:'Laser',undo:'Annuler',redo:'Rétablir',insert:'Insérer un espace',more:'Options'};
const labels={pen:['Bleu','Violet','Vert','Rose','Noir'],marker:['Bleu','Rose','Violet','Vert','Jaune']};

function button(name) {
  const b=document.createElement('button');
  b.type='button'; b.id=name; b.title=names[name]; b.setAttribute('aria-label',names[name]);
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
  return b;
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
  group('pen','marker','eraser','laser');
  const palette=group(), nibs=group();
  group('insert','more');
  document.body.prepend(bar);
  const menu=document.createElement('div');
  menu.className='menu'; menu.hidden=true;
  menu.innerHTML='<button id="backup">Exporter une sauvegarde</button>'+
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
    tool=type;
    if(type==='pen'||type==='marker') lastInk=type;
    document.body.dataset.tool=type;
    for(const key of ['pen','marker','eraser','laser']) buttons[key].setAttribute('aria-pressed',String(tool===key));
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
  for(const key of ['pen','marker','eraser','laser']) buttons[key].onclick=()=>switchTool(key);
  switchTool(tool);
  const notice=document.createElement('div');
  notice.className='notice'; notice.setAttribute('role','status'); notice.hidden=true;
  document.body.append(notice);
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
