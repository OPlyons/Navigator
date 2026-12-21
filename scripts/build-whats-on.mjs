import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {renderMasthead} from './render-masthead.mjs';
import {AREAS,unresolvedSourceNotice} from '../navigator/shared.mjs';
import {categories,choices} from '../site/whats-on/search.js';
import {buildEventFeeds} from './build-event-feeds.mjs';
import {validDay,occurrences,instant,add} from '../site/whats-on/dates.js';

const tags = new Set(['age','community','referral','access','comfort'].flatMap(k=>Object.keys(choices[k])));
const time = t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const dateList = a=>Array.isArray(a) && a.every(validDay) && a.length===new Set(a).size;
const publicLink = value=>{
  try {const url=new URL(value);return url.protocol==='https:' && !url.username && !url.password && !/[\r\n]/.test(value);}
  catch{return false;}
};
export function validate(events){
  const ids=new Set(),dup=new Set();
  for(const e of events){
    const check=(ok,msg)=>{if(!ok)throw Error('What’s On '+e.id+' — '+msg);};
    check(/^[a-z0-9][a-z0-9-]+$/.test(e.id) && !ids.has(e.id),'invalid or repeated ID');
    ids.add(e.id);
    check(['name','org','url','description','venue','checked'].every(k=>typeof e[k]==='string' && e[k].trim()),'missing event information');
    check(Object.hasOwn(AREAS,e.area) && Object.hasOwn(categories,e.category),'unknown area or category');
    check(validDay(e.checked) && publicLink(e.url) && (!e.link || publicLink(e.link)),'source or check date');
    check(!e.tags || e.tags.every(t=>tags.has(t) && !['small','info'].includes(t)),'unknown tag');
    check(!e.mode || ['online','hybrid','local'].includes(e.mode),'mode');
    check(!e.status || ['check','cancelled','paused'].includes(e.status),'status');
    check(e.rule || e.dates?.length,'no dates');
    check(!e.dates || dateList(e.dates),'invalid dates');
    check(!e.cancelled || dateList(e.cancelled),'invalid cancellations');
    if(e.rule){
      const r=e.rule;
      check(r.days?.length && r.days.every(n=>Number.isInteger(n)&&n>=1&&n<=7),'days');
      check(!r.nth || [r.nth].flat().every(n=>[-1,1,2,3,4,5].includes(n)),'ordinal');
      check(!r.from || validDay(r.from),'anchor');
      check(!r.interval || (r.interval===2 && validDay(r.from)),'fortnightly anchor');
      check(!r.until || validDay(r.until) && (!r.from || r.until>=r.from),'end date');
      check(!r.skip || dateList(r.skip),'exceptions');
      check(!r.terms || r.terms.every(([a,b])=>validDay(a)&&validDay(b)&&a<=b),'terms');
    }
    for(const [day,change] of Object.entries(e.changes||{})){
      check(validDay(day) && Object.keys(change).every(k=>['start','end','venue','price','cost','booking','link','join','deadline','notes','access','contact'].includes(k)),'session changes');
    }
    for(const change of [{},...Object.values(e.changes||{})]){
      const v={...e,...change};
      check((time(v.start) || (!v.start && !e.rule && !v.end)) && (!v.end || time(v.end) && v.end>v.start),'times');
      check(!v.link || publicLink(v.link),'booking link');
      check(v.price===undefined || (Number.isFinite(v.price) && v.price>=0),'price');
      check(!v.booking || ['book','drop'].includes(v.booking),'booking');
      check(!v.deadline || /(?:Z|[+-]\d\d:\d\d)$/.test(v.deadline) && Number.isFinite(Date.parse(v.deadline)),'booking deadline');
    }
    const key=JSON.stringify([e.name.toLowerCase().replace(/\W/g,''),e.venue.toLowerCase().replace(/\W/g,''),e.start,e.rule,e.dates]);
    check(!dup.has(key),'duplicate activity');dup.add(key);
  }
  return events;
}
export async function loadEvents(root){
  const dir=path.join(root,'data/events');
  const all=[];
  for(const file of (await fs.readdir(dir)).filter(f=>f.endsWith('.json')).sort()){
    const groups=JSON.parse(await fs.readFile(path.join(dir,file),'utf8'));
    for(const {events,...source} of groups){
      for(const e of events)all.push({...source,...e,area:file.replace(/\.json$/,'')});
    }
  }
  return validate(all);
}

export function calendarNavigation(template){
  const calendar=`<svg aria-hidden="true" focusable="false" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
    <path fill="currentColor" d="M5 7h21v19H5z"/>
    <path fill="var(--white)" d="M3 5h21v19H3z"/>
    <path fill="var(--pink)" d="M3 5h21v6H3z"/>
    <path d="M8 2v5m11-5v5m-10 10 3 3 6-6"/>
  </svg>`;
  const link=`<a data-nav="whats-on" href="/whats-on/" class="calendar-nav-link">${calendar}<span>What’s On</span></a>`;
  return template.replace('<a data-nav="guides"',link+'<a data-nav="guides"')
    .replace(/(<h1 id="privacy-heading"[^>]*>[^<]*<\/h1>)/,'$1<p>Navigator keeps the area you choose and the IDs of support services you save in this tab. Choose All areas to clear the area. Use Saved to remove bookmarks, or close the tab to clear these choices. Activity dates and public corkboard bookmarks can stay on this device after the tab closes. Corkboard bookmarks expire with the notice.</p><p>What’s On searches stay in this tab. If you save a date, its activity ID and date stay in this browser. Other people using it can see your plan. Use Delete all in My activities to clear it. A one-off calendar entry is a separate copy. A subscription lets your calendar provider fetch a public activity link for updates. Remove subscriptions in your calendar app.</p>');
}
// Only explicit catalogue IDs connect the pages. A venue or an organiser's
// name can represent several unrelated services, even within one borough.
export function linkServices(events,directory){
  const resources=new Map(directory.resources.map(e=>[e.id,e]));
  for(const e of events){
    delete e.service;
    const resource=resources.get(e.resourceId);
    if(!resource || unresolvedSourceNotice(resource))continue;
    e.service={id:resource.id,name:resource.name};
  }
  // Give the directory just the latest usable timestamp for each service.
  // Use the same London dates, exceptions and booking deadlines as the calendar.
  const until=Object.create(null);
  const linked=events.filter(e=>e.service);
  if(!linked.length)return until;
  const start=Math.min(...linked.map(e=>Date.parse(e.checked)));
  for(const row of occurrences(linked,start)){
    const cutoff=row.at??instant(add(row.date,1),'00:00');
    const expires=row.deadline?Math.min(cutoff,Date.parse(row.deadline)):cutoff;
    until[row.service.id]=Math.max(until[row.service.id]||0,expires);
  }
  return until;
}
export async function buildWhatsOn({root,out,template,directory,interactions}){
  const read=p=>fs.readFile(path.join(root,p),'utf8');
  const events=await loadEvents(root);
  const activityUntil=linkServices(events,directory);
  const folder=path.join(out,'whats-on');
  await fs.mkdir(folder,{recursive:true});
  await buildEventFeeds(events,folder);
  const map=template.match(/<div id="area-map-panel"[\s\S]*?<\/details><\/div>/)?.[0]
    .replace('Wider support','Wider London &amp; online').replaceAll('service addresses','venue addresses')
    .replace('Check joining details and availability with the service.','Check dates and places with the organiser.');
  const dialog=template.match(/<dialog id="resource-suggestion-dialog"[\s\S]*?<\/dialog>/)?.[0]
    .replace('Tell us about a resource to add','Suggest an event')
    .replace('Suggest a group, activity or service. We will check it before adding it to the directory.','Tell us about a public activity or a change. We check each suggestion before it can appear.')
    .replace('Resource name','Event or group name').replace('maxlength="120"','maxlength="90"')
    .replace('What does it offer?','What should we add or change?')
    .replace('A short description of the support or activity','Give the day, time, venue name and any changes.')
    .replace('href="#resource-suggestion-privacy"','href="/#resource-suggestion-privacy"')
    .replace('<label for="resource-suggestion-name">','<label for="suggest-kind">What are you suggesting?</label><select id="suggest-kind"><option>New event</option><option>Regular group</option><option>Change</option><option>Cancellation</option><option>Accessibility</option><option>Correction</option></select><label for="event-report-date">Affected date (optional)</label><input type="date" id="event-report-date"><label for="resource-suggestion-name">');
  if(!map || !dialog)throw Error('Shared event controls missing');
  const slots={masthead:renderMasthead(template,'whats-on'),map,dialog,events:JSON.stringify(events).replaceAll('<','\\u003c')};
  // Serve all the relative imports from one versioned folder. A returning
  // browser must not mix a new page with cached cards or calendar logic.
  const ui={
    'calendar.css':(await Promise.all(['site/community-design.css','site/resource-suggestions.css','site/whats-on/calendar.css'].map(read))).concat(interactions).join('\n'),
    'shared.js':await read('navigator/shared.mjs'),
    'suggest.js':await read('site/resource-suggestions.js')
  };
  for(const file of ['app','dates','search','cards','organisers','motifs','picker'])ui[file+'.js']=await read('site/whats-on/'+file+'.js');
  const version='ui-'+createHash('sha256').update(JSON.stringify(ui)).digest('hex').slice(0,16);
  const assetDir=path.join(folder,version);
  await fs.mkdir(assetDir,{recursive:true});
  for(const [name,contents] of Object.entries(ui))await fs.writeFile(path.join(assetDir,name),contents);
  let html=(await read('site/whats-on/index.html'))
    .replace('href="./calendar.css"','href="./'+version+'/calendar.css"')
    .replace('src="./app.js"','src="./'+version+'/app.js"');
  for(const [name,markup] of Object.entries(slots))html=html.replace('<!-- '+name+' -->',()=>markup);
  await fs.writeFile(path.join(folder,'index.html'),html);
  return activityUntil;
}
