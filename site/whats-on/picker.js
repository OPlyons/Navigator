import {esc} from './cards.js';
import {motif} from './motifs.js';

const $=id=>document.getElementById(id);
const featured=['Mind','Age UK','FoodCycle','GoodGym','parkrun','CAAS'];
const normalise=text=>text.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const count=n=>n+(n===1?' activity':' activities');

// Each credited host counts the activity once, regardless of repeat dates.
export function organisationGroups(rows,available){
  const groups=new Map();
  for(const e of rows){
    for(const name of e.brands){
      if(!groups.has(name))groups.set(name,{ids:new Set(),names:new Set()});
      if(name===e.brand)groups.get(name).names.add(e.org);
    }
  }
  for(const e of available){
    for(const name of e.brands)groups.get(name).ids.add(e.id);
  }
  return groups;
}

export function organisationPicker(onChange){
  const panel=$('org-picker'),strip=$('org-featured'),list=$('org-list'),search=$('org-query');
  const selected=new Set();
  let draft,groups=new Map(),previous='';
  function tile(name,selection,match=''){
    const n=groups.get(name).ids.size;
    const hint=match && match!==name?'<small>'+esc(match)+'</small>':'';
    return '<button data-org="'+esc(name)+'" aria-pressed="'+selection.has(name)+'">'+motif(name)+
      '<span>'+esc(name)+hint+'<small>'+count(n)+'</small></span></button>';
  }
  function update(rows,available){
    groups=organisationGroups(rows,available);
    const names=featured.filter(name=>groups.has(name));
    const signature=names.join('|');
    if(signature!==previous){
      strip.innerHTML=names.map(name=>tile(name,selected)).join('');
      previous=signature;
    }
    for(const b of strip.children){
      b.setAttribute('aria-pressed',String(selected.has(b.dataset.org)));
      const number=count(groups.get(b.dataset.org).ids.size);
      if(b.querySelector('small').textContent!==number)b.querySelector('small').textContent=number;
    }
    $('org-browse').textContent='All organisations ('+groups.size+')';
    $('org-clear').hidden=!selected.size;
    $('org-clear').textContent='Clear selection ('+selected.size+')';
  }
  function summarise(){
    $('org-apply').textContent=draft.size?'Show activities ('+draft.size+' selected)':'Show all activities';
    $('org-reset').disabled=!draft.size;
  }
  function draw(){
    const q=normalise(search.value);
    const tiles=[];
    // Keep all organisers searchable, with those that have matches first.
    for(const name of [...groups.keys()].sort((a,b)=>Number(!!groups.get(b).ids.size)-Number(!!groups.get(a).ids.size) || a.localeCompare(b,'en'))){
      const alias=normalise(name).includes(q)?name:[...groups.get(name).names].find(org=>normalise(org).includes(q));
      if(alias)tiles.push(tile(name,draft,alias));
    }
    list.innerHTML=tiles.join('');
    list.scrollTop=0;
    $('org-count').textContent=tiles.length?tiles.length+(tiles.length===1?' organisation':' organisations'):'No matches. Try a shorter name.';
    summarise();
  }
  $('org-browse').addEventListener('click',()=>{
    draft=new Set(selected);
    search.value='';draw();panel.showModal();
  });
  search.addEventListener('input',draw);
  list.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b)return;
    const name=b.dataset.org;
    if(!draft.delete(name))draft.add(name);
    b.setAttribute('aria-pressed',String(draft.has(name)));
    summarise();
  });
  $('org-reset').addEventListener('click',()=>{draft.clear();search.value='';draw();search.focus();});
  $('org-close').addEventListener('click',()=>panel.close());
  $('org-apply').addEventListener('click',()=>{
    selected.clear();
    for(const name of draft)selected.add(name);
    panel.close();onChange(true);
  });
  $('org-clear').addEventListener('click',()=>{selected.clear();onChange(false);$('org-browse').focus();});
  strip.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b)return;
    if(!selected.delete(b.dataset.org))selected.add(b.dataset.org);
    onChange(false);
  });
  return {selected,update};
}
