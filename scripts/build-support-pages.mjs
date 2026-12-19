import fs from 'node:fs/promises';
import path from 'node:path';
import {renderMasthead} from './render-masthead.mjs';
import {AREAS,unresolvedSourceNotice} from '../navigator/shared.mjs';
import {loadEvents} from './build-whats-on.mjs';
import {dateText,occurrences,instant,validDay,add} from '../site/whats-on/dates.js';

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tree=`<svg viewBox="0 0 42 42" aria-hidden="true" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path fill="var(--mint)" stroke="var(--ink)" d="m19 7 10 14h-4l10 12H4l10-12H9Z"/><path fill="var(--peach)" d="M18 33h4v5h-4z"/><path fill="var(--peach)" stroke="var(--ink)" d="m19 1 2 5 6 .5-4 4 1 6-5-3-5 3 1-6-4-4 6-.5Z"/><path fill="none" d="M4 5v8M0 9h8m27 1v8m-4-4h8"/><g fill="var(--crisis)" stroke="var(--ink)"><circle cx="15" cy="26" r="2.6"/><circle cx="23" cy="21" r="2.4"/><circle cx="26" cy="30" r="2.4"/></g></svg>`;
const shortcut=`<a class="winter-link" href="/christmas/">${tree}Christmas help</a>`;

const christmas='2026-12-25', lastDay='2027-01-03';
const areaNames={...AREAS,london:'London'};
const areas=Object.keys(AREAS).filter(k=>k!=='wider-support').sort((a,b)=>AREAS[a].localeCompare(AREAS[b]));
const topics={
 day:['Christmas Day','peach','Places to spend Christmas Day','Friday 25 December 2026. Some meals need booking. Check there’s space and plan how to get home. London buses and the Tube won’t run. <a href="https://tfl.gov.uk/status-updates/major-works-and-events/christmas-and-new-year-travel">Check travel with TfL</a>.'],
 warm:['Warm spaces','mint','Somewhere warm to sit','Find a library, café or community room where you can warm up. Check holiday opening hours before you travel, especially on Christmas Day.'],
 gifts:['Children’s presents','pink','Help getting presents for children','Some toy appeals have closed. Call first to check there are gifts left and ask if someone needs to refer you. You can also look for free toys nearby.'],
 food:['Food and bills','acid','Food, heating and bills','Find help with a food shop, school holiday meals or topping up your meter. Check who can apply and when you can collect food.'],
 company:['Company and wellbeing','lilac','If Christmas feels difficult','You might want someone to talk to, a quieter day or a little more control over your plans. For immediate support, see <a href="/#urgent">Crisis help</a>.'],
 hours:['Holiday opening times','sky','Opening times and closures','Check pharmacies, travel and changes to local services. If a service is missing here, check with them directly before you set out.'],
 activities:['Festive activities','peach','Festive activities','Christmas and New Year events from 19 December to 3 January. See <a href="#day">Christmas Day</a> for 25 December or <a href="/whats-on/">What’s On</a> for the full calendar.']
};
const symbols={
 day:'<rect x="4" y="6" width="28" height="27" rx="2"/><path d="M4 13h28M11 3v6M25 3v6M10 20c0-4 7-4 6 0 0 2-6 6-6 7h6m10-10h-6v5c9-3 8 8 0 5"/>',
 warm:'<path d="M5 14h21v7q0 10-10 10h-1Q5 31 5 21zM26 16c10-3 9 9 0 9M3 32h27M10 10c-4-4 4-4 0-8m6 8c-4-4 4-4 0-8m6 8c-4-4 4-4 0-8"/>',
 gifts:'<path d="M5 17h26v15H5zM3 11h30v6H3zM15 11h6v21h-6zM18 11C-3 12 12-8 18 11c21 1 6-19 0 0Z"/>',
 food:'<path d="M3 14h30l-4 17H7zM10 14l6-10m10 10L20 4M11 19l1 7m6-7v7m7-7-1 7"/>',
 company:'<path d="M5 5h20v16H13l-7 6v-6H3V5z"/><path d="M25 13h8v14h-3v6l-7-6h-8v-6h10zM9 13h.2m5.8 0h.2m4.8 0h.2"/>',
 hours:'<circle cx="18" cy="18" r="15"/><path d="M18 8v11l7 3"/>'
};
const icon=key=>`<svg aria-hidden="true" viewBox="0 0 36 36" fill="var(--white)" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">${symbols[key]}</svg>`;
const phoneLinks=s=>esc(s).replace(/\b0(?:\d[ ]?){9}\d\b/g,p=>`<a href="tel:${p.replaceAll(' ','')}">${p}</a>`);
const after=day=>instant(add(day,1),'00:00');
const eventHref=e=>'/whats-on/#event/'+e.id+'/'+e.date;
const resourceHref=r=>'/#service/'+r.id;
function card(row){
 const {areas:list,name,detail,url,when,expires,link,action,scope}=row;
 const region=scope||list.map(k=>areaNames[k]).join(' • ')||'All areas';
 return `<article data-areas="${esc(list.join(' '))}"${expires?' data-expiry="'+expires+'"':''}>
  <p class="place-label">${esc(region)}${when?' · '+esc(when):''}</p>
  <h3>${esc(name)}</h3>
  <p>${phoneLinks(detail)}</p>
  <div class="help-links"><a href="${esc(url)}">${action||'Visit website'}<span class="sr-text"> for ${esc(name)}</span> <span aria-hidden="true">${url.startsWith('/')?'→':'↗'}</span></a>${link?`<a href="${esc(link)}">Details and calendar<span class="sr-text"> for ${esc(name)}</span></a>`:''}</div>
 </article>`;
}
function collect(season,directory,events){
 const lists=Object.fromEntries(Object.keys(topics).map(key=>[key,[]]));
 const onDay=new Map(events.filter(e=>e.date===christmas).map(e=>[e.id,e]));
 const matches=new Set();
 for(const r of season.resources){
  if(!Object.hasOwn(lists,r.type)||!r.areas.every(a=>Object.hasOwn(areaNames,a))||!r.name||!r.detail||new URL(r.url).protocol!=='https:'||
   (r.until&&!validDay(r.until))||(r.ends&&(!r.until||!Number.isFinite(instant(r.until,r.ends))))){
   throw Error('Check the Christmas listing for '+r.name);
  }
  const e=onDay.get(r.event);
  if(r.event&&!e)continue; // Removed, moved, paused or cancelled in What’s On.
  if(e)matches.add(e.id);
  const expiry=r.ends?instant(r.until,r.ends):r.until?after(r.until):Infinity;
  const expires=Math.min(expiry,e?.deadline?Date.parse(e.deadline):Infinity,e?.finish||e?.at||Infinity);
  const row={...r,expires:Number.isFinite(expires)?expires:null,link:e&&eventHref(e)};
  lists[r.type].push(row);
  if(r.alsoDay)lists.day.push({...row,expires:Math.min(expires,after(christmas))});
 }
 for(const e of events){
  const day=e.date===christmas;
  if(day?matches.has(e.id):!/christmas|xmas|festive|new year|boxing day|winter warm|carols/i.test(e.name+' '+e.description))continue;
  const time=[e.start,e.end].filter(Boolean).join('–');
  const when=[day?'':dateText(e.date).slice(0,-5),time,e.price===0?'Free':null].filter(Boolean).join(' · ');
  const expires=Math.min(e.deadline?Date.parse(e.deadline):Infinity,(e.booking==='drop'&&e.finish)||e.at||after(e.date));
  const online=e.mode==='online',wider=e.area==='wider-support';
  lists[day?'day':'activities'].push({
   areas:online?[]:wider?['london']:[e.area],scope:online?'Online':'',name:e.name,
   detail:[e.venue.replace(/([^.!?])$/,'$1.'),e.who,e.join].filter(Boolean).join(' '),when,expires,url:eventHref(e),action:'Details and calendar'
  });
 }
 for(const r of directory.resources){
  const note=r.serviceNotice;
  if(!note?.text||!validDay(note.through)||note.through<season.checked||unresolvedSourceNotice(r)||
     !/december|january|christmas|new year|festive|holiday|winter/i.test(note.text))continue;
  lists.hours.push({areas:r.directoryId==='wider-support'?[]:[r.directoryId],name:r.name,detail:note.text,
   url:resourceHref(r),action:'View service',expires:after(note.through)});
 }
 return lists;
}
function festivePage(lists,season){
 const choice=(key,[label,colour])=>`<a href="#${key}" style="--accent:var(--${colour})">${icon(key)}<span>${label}</span></a>`;
 return `<div class="support-hero winter">
  <div><p class="overline">Winter 2026 / 27</p><h1>Christmas help</h1><p>Somewhere warm, a meal with other people or help finding a present.</p></div>
  <img alt="" width="460" height="176" src="./winter.svg">
 </div>
 <div id="choices" tabindex="-1">
  <div class="choice-heading"><h2>What would help?</h2>
   <label hidden id="area-label">Choose an area <select id="winter-area"><option value="">All areas</option>${areas.map(k=>`<option value="${k}">${esc(AREAS[k])}</option>`).join('')}</select></label>
  </div>
  <nav class="topic-grid" aria-label="Christmas help">${Object.entries(topics).slice(0,6).map(([k,t])=>choice(k,t)).join('')}</nav>
  <div class="festive-more"><a href="#activities">Festive activities <span aria-hidden="true">→</span></a><a href="/whats-on/">Full What’s On calendar</a></div>
 </div>
 <p id="winter-ended" hidden>This guide was made for Christmas 2026. For current dates and services, try <a href="/">Find support</a> or <a href="/whats-on/">What’s On</a>.</p>
 <noscript><p>This guide was checked on 19 December 2026. With JavaScript off, past dates are still shown. Check the date before travelling.</p></noscript>
 ${Object.entries(topics).map(([id,[,,title,note]])=>`<section id="${id}" class="festive-list" aria-labelledby="${id}-title">
  <div class="results-title"><h2 id="${id}-title" tabindex="-1">${title}</h2><a href="#choices">Back to choices ↑</a></div>
  <p class="advice">${note}</p>
  <p class="result-count" aria-live="polite"></p>
  <div class="help-cards">${lists[id].map(card).join('\n')}</div>
  <button type="button" class="more-help" hidden>Show more</button>
  <a class="return" href="#choices">Back to choices ↑</a>
 </section>`).join('')}
 <p class="checked">Christmas guide checked on ${dateText(season.checked)}. Availability can change. <a href="/#contact">Tell us about a change</a>.</p>`;
}
const petTopics={food:'Pet food',vet:'Vet bills',care:'Help caring for a pet',safety:'Fostering if you’re leaving abuse',loss:'Losing a pet'};
function petPage(directory){
 const pets=directory.resources.filter(r=>r.petSupport);
 const groups=Object.entries(petTopics).filter(([key])=>pets.some(r=>r.petSupport===key));
 return `<div class="support-hero pets"><div><a href="/guides/">← Practical guides</a><h1>Help with pets</h1><p>Find pet food, help with vet bills or someone to look after your pet while you’re in hospital.</p></div>
 <svg aria-hidden="true" viewBox="0 0 112 104" fill="var(--white)" stroke="currentColor" stroke-width="4"><ellipse cx="16" cy="45" rx="11" ry="16" transform="rotate(-25 16 45)"/><ellipse cx="96" cy="45" rx="11" ry="16" transform="rotate(25 96 45)"/><ellipse cx="41" cy="21" rx="12" ry="17"/><ellipse cx="71" cy="21" rx="12" ry="17"/><path d="M56 42c-16 0-19 13-29 24-15 16-2 38 16 30q13-6 26 0c18 8 31-14 16-30C75 55 72 42 56 42Z"/><path fill="var(--crisis)" d="M56 80Q32 63 48 59Q53 58 56 63Q59 58 64 59Q80 63 56 80Z"/></svg></div>
 <nav class="pet-choices" aria-label="Help with pets">${groups.map(([k,t])=>`<a href="#${k}">${t}</a>`).join('')}</nav>
 ${groups.map(([k,t])=>`<section id="${k}" class="pet-section"><h2>${t}</h2><div class="help-cards">${pets.filter(r=>r.petSupport===k).map(r=>`<article>
 <h3>${esc(r.name)}</h3><p>${esc(r.description)}</p><p>${esc(r.who)}</p><p>${phoneLinks(r.access)}</p><p>${phoneLinks(unresolvedSourceNotice(r)||r.check)}</p>
 <div class="help-links"><a href="${resourceHref(r)}">View listing<span class="sr-text"> for ${esc(r.name)}</span></a>${unresolvedSourceNotice(r)?'':`<a href="${esc(r.url)}">Visit website<span class="sr-text"> for ${esc(r.name)}</span> ↗</a>`}</div>
 </article>`).join('')}</div></section>`).join('')}`;
}
function page(template,title,content,winter){
 const header=renderMasthead(template,'guides');
 return `<!doctype html>
<html lang="en-GB"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>${title} | Community Navigator</title>
<link rel="icon" href="/assets/favicon-64.png"><link rel="stylesheet" href="/assets/support-pages.css">
<script defer src="/assets/reading-navigation.js"></script>${winter?'<script defer src="./christmas.js"></script>':''}
</head><body><a class="skip-link" href="#main">Skip to content</a>
${winter?header.replace(' aria-current="page"',''):header}
<main id="main" class="support-guide">${content}</main>
<footer class="support-footer"><span class="navigator-credit"><!-- project credit --></span><a href="/">Find support</a><a href="/guides/">Practical guides</a>${winter?'<a href="/guides/pets/">Help with pets</a>':''}<a href="/#urgent">Crisis help</a><button type="button" id="print-page">Print this page</button></footer>
</body></html>`;
}
export async function buildSupportPages({root,out,template,directory}){
 const read=file=>fs.readFile(path.join(root,file),'utf8');
 const season=JSON.parse(await read('config/christmas-2026.json'));
 const events=occurrences(await loadEvents(root),instant(season.checked,'00:00')).filter(e=>e.confirmed&&e.date>=season.checked&&e.date<=lastDay);
 const lists=collect(season,directory,events);
 await fs.mkdir(path.join(out,'christmas'),{recursive:true});
 await fs.mkdir(path.join(out,'guides/pets'),{recursive:true});
 await fs.writeFile(path.join(out,'assets/support-pages.css'),await read('site/community-design.css')+'\n'+await read('site/support-pages.css'));
 for(const file of ['christmas.js','winter.svg'])await fs.copyFile(path.join(root,'site',file),path.join(out,'christmas',file));
 await fs.writeFile(path.join(out,'christmas/index.html'),page(template,'Christmas help',festivePage(lists,season),true));
 await fs.writeFile(path.join(out,'guides/pets/index.html'),page(template,'Help with pets',petPage(directory),false));
 return season.showButton?template.replace('<span id="directory-coverage"',shortcut+'<span id="directory-coverage"'):template;
}
