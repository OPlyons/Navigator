// Read only. Generate the review queue from current source files, never from descriptions supplied by visitors.
import {fileURLToPath} from 'node:url';
import {loadEvents} from '../../scripts/build-whats-on.mjs';
import {occurrences,today,add,regular} from '../../site/whats-on/dates.js';
import {AREAS} from '../../navigator/shared.mjs';
import {categories} from '../../site/whats-on/search.js';
const root=fileURLToPath(new URL('../../',import.meta.url));
const now=Date.now(),day=today(now),events=await loadEvents(root),rows=occurrences(events,now);
const unique=xs=>[...new Set(xs)];
const distinct=xs=>unique(xs.map(e=>e.id)).length;
const active=new Set(rows.map(e=>e.id));
const totals=xs=>({activities:distinct(xs),sessions:xs.length,published:xs.filter(e=>e.confirmed).length,expected:xs.filter(e=>!e.confirmed).length,free:distinct(xs.filter(e=>e.price===0))});
const byField=(dict,key)=>Object.fromEntries(Object.keys(dict).map(k=>[k,distinct(rows.filter(e=>e[key]===k))]).sort((a,b)=>a[1]-b[1]));
const week=add(day,-7),next=add(day,7);
const groups=Map.groupBy(events,e=>e.url);
const queue=[...groups].map(([url,list])=>({
  url,links:unique(list.flatMap(e=>[e.link,...Object.values(e.changes||{}).map(change=>change.link)]).filter(Boolean)),
  ids:list.map(e=>e.id),checked:list.map(e=>e.checked).sort()[0],
  urgent:list.some(e=>e.status==='check'||e.dates?.some(d=>d>=day&&d<=next)||e.rule&&add(e.checked,42)<=next)
})).sort((a,b)=>Number(b.urgent)-Number(a.urgent)||a.checked.localeCompare(b.checked));
const collisions=new Map();
for(const e of rows){
  const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
  const location=e.mode==='online'?e.org:e.venue.match(/\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/i)?.[0]||e.venue;
  const k=[norm(location),e.date,e.start,norm(e.name)].join('|');
  if(!collisions.has(k))collisions.set(k,new Set());
  collisions.get(k).add(e.id);
}
const stats={
  day,totalRecords:events.length,sourcePages:queue.length,...totals(rows),
  onlineOrHybrid:distinct(rows.filter(e=>['online','hybrid'].includes(e.mode))),
  areas:byField(AREAS,'area'),categories:byField(categories,'category'),
  recurring:events.filter(regular).length,checkedSince:week,
  checkedRecurring:events.filter(e=>regular(e)&&e.checked>=week).length,
  expiringRules:events.filter(e=>e.rule&&add(e.checked,42)<=next).map(e=>e.id),
  endedOneOffs:events.filter(e=>!regular(e)&&!active.has(e.id)&&e.dates?.some(d=>d>=week&&d<=day)).map(e=>e.id),
  checkFlags:events.filter(e=>e.status==='check'||e.status==='paused').map(e=>e.id),
  potentialDuplicates:unique([...collisions.values()].filter(s=>s.size>1).map(s=>[...s].sort().join(', ')))
};
console.log(JSON.stringify(process.argv.includes('--sources')?queue:stats,null,2));
