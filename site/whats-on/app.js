import {AREAS,namedLocalAreas,sensitiveInput} from './shared.js';
import {today,add,weekday,monday,dateText,days,occurrences,soon,regular,calendarHold,diaryLink} from './dates.js';
import {organisersFor,matchesOrganisation} from './organisers.js';
import {organisationPicker} from './picker.js';
import {choices,fields,matches,parse,categories} from './search.js';
import {esc,card,permalink,download,timeLabel,weeklyPick} from './cards.js';

const $=id=>document.getElementById(id);
const areas={...AREAS,'wider-support':'Wider London & online'};
window.CNWLNavigatorCore={AREAS:areas,sensitiveInput};
import('./suggest.js');
const records=JSON.parse($('catalogue').textContent);
for(const e of records){
  e.brands=organisersFor(e);
  e.brand=e.brands[0];
}
const searchMore=$('more-filters');
const organisationNames=new Map(records.flatMap(e=>e.brands.map(name=>[name.toLowerCase(),name])));
const orgs=organisationPicker(focus=>{
  if(queryOrg){queryOrg='';$('q').value='';}
  edit();
  if(focus)jumpToResults();
});
for(const e of records)e.text=[e.name,e.org,e.brand,e.description,e.who,e.venue,e.expect,categories[e.category],e.notes].join(' ').toLowerCase().replace(/[’']/g,'');
const filters=$('filters'), guided=$('guided');
const catalogue=new Map(records.map(e=>[e.id,e]));
const services=new Map(records.filter(e=>e.service).map(e=>[e.service.id,e.service.name]));
const serviceHash=()=>location.hash.startsWith('#service/')?location.hash:'';
function clearService(){
  if(serviceHash())history.replaceState(history.state,'',location.pathname);
}
const views={upcoming:'Upcoming',today:'Today',tomorrow:'Tomorrow',week:'This week',weekend:'This weekend',month:'Month',regular:'Regular groups',map:'Map'};
const options={...choices,area:areas};
function select(name,label=fields[name],blank='Any'){
  return '<label><span>'+esc(label)+'</span><select name="'+name+'"><option value="">'+blank+'</option>'+Object.entries(options[name]).map(([id,title])=>'<option value="'+id+'">'+esc(title)+'</option>').join('')+'</select></label>';
}
$('basics').innerHTML=select('area','Area','All areas')+select('category','Activity','All activities');
const timing=document.createElement('div');
timing.className='pair';
timing.innerHTML=select('day','Day')+select('time','Time');
$('when-filters').insertAdjacentHTML('beforeend',select('duration')+select('repeat'));
$('when-filters').prepend(timing);
$('joining-filters').innerHTML=['cost','booking','mode','referral'].map(k=>select(k)).join('');
$('people-filters').innerHTML=['comfort','access','age','community'].map(k=>select(k)).join('');
const smallScreen=matchMedia('(max-width:52rem)');
function positionSuggestion(){
  if(smallScreen.matches){
    document.querySelector('.end-results').append($('suggest'));
  }else{
    $('guide').before($('suggest'));
  }
}
smallScreen.addEventListener('change',positionSuggestion);positionSuggestion();
$('questions').innerHTML=select('category','What do you enjoy?','Anything')+'<div class="pair">'+select('day','Which day?')+select('time','What time?')+'</div>'+select('comfort','What would help you feel comfortable?')+select('cost','What fits your budget?');
$('destinations').insertAdjacentHTML('beforeend',Object.entries(areas).map(([id,label])=>'<label class="check"><input type="checkbox" name="places" value="'+id+'">'+esc(label)+'</label>').join(''));
$('views').innerHTML=Object.entries(views).map(([k,v])=>'<button data-view="'+k+'" aria-pressed="false">'+v+'</button>').join('');
const storageKey='navigator.activities.v1';
let saved=new Set(), persistent=true;
function readSaved(){
  try{
    const items=JSON.parse(localStorage.getItem(storageKey)||'[]');
    if(!Array.isArray(items))return false;
    const next=new Set(items.filter(k=>typeof k==='string' && /^[a-z0-9-]+@\d{4}-\d\d-\d\d$/.test(k)));
    if(next.size===saved.size && [...next].every(key=>saved.has(key)))return false;
    saved=next;
    return true;
  }catch{persistent=false;return false;}
}
readSaved();
function persist(){
  try{
    if(saved.size)localStorage.setItem(storageKey,JSON.stringify([...saved]));
    else localStorage.removeItem(storageKey);
    persistent=true;
  }catch{persistent=false;}
  window.NavLocal?.updated();
}
let day, all, byKey, series;
function refresh(){
  day=today();$('date').min=day;
  all=occurrences(records);
  byKey=new Map(all.map(e=>[e.key,e]));
  series=Map.groupBy?Map.groupBy(all,e=>e.id):all.reduce((m,e)=>m.set(e.id,[...(m.get(e.id)||[]),e]),new Map());
}
refresh();
let view='upcoming',anchor=day,picked='',words=[],places=[],quantity=12,randomKey='',travel=30,shared='',lastQuery={},near=false;
let visible=[],plan=[];
function notice(message=''){
  $('notice').textContent=[message,!persistent?'Your browser has blocked storage. Changes only apply in this tab. Check saved activities again before leaving a shared device.':''].filter(Boolean).join(' ');
}
const control=name=>filters.elements.namedItem(name);
const prefs=()=>({...Object.fromEntries(new FormData(filters)),words,areas:places,organisations:[...orgs.selected]});
const nextMonth=(d,n)=>{const a=new Date(d.slice(0,7)+'-01');a.setUTCMonth(a.getUTCMonth()+n);return a.toISOString().slice(0,10);};
const between=(date,from,until)=>date>=from && date<=until;
function removeLink(){
  if(location.hash.startsWith('#event/'))history.replaceState({},'',location.pathname);
  shared='';
}
// Browsing context stays in memory only. A saved plan has its own week and
// selected day, so opening it must not reset the search or move its calendar.
let previousBrowse=null,queryOrg='',queryAreas=false,groupDates=false;
const lowEnergy=()=>document.documentElement.classList.contains('low-energy');
let firstIdea=0;
document.addEventListener('energychange',()=>{
  firstIdea=0;quantity=12;
  document.body.classList.remove('extra-search');
  $('energy-options').setAttribute('aria-expanded','false');
  $('energy-options').textContent='More search options';
  render();
});
function rememberBrowse(service=serviceHash(),openingDate=false){
  if(view==='detail'||view==='mine'&&!openingDate)return;
  const origin=document.activeElement?.closest('a[href^="#event/"]');
  previousBrowse={view,anchor,picked,quantity,randomKey,service,firstIdea,
    beforePlan:view==='mine'?previousBrowse:null,y:scrollY,link:origin?.hash,fromPick:!!origin?.closest('#week-picks')};
}
function returnToBrowse(){
  if(previousBrowse?.service && !serviceHash()){
    history.replaceState(history.state,'',previousBrowse.service);
  }
  removeLink();notice();
  if(!previousBrowse){show('upcoming',true);return;}
  ({view,anchor,picked,quantity,randomKey,firstIdea}=previousBrowse);
  const {y,link,fromPick}=previousBrowse;
  previousBrowse=previousBrowse.beforePlan;
  if(picked && picked<day)picked='';
  if(anchor<day)anchor=day;
  render();
  const origin=link && Array.from($(fromPick?'week-picks':'results').querySelectorAll('a')).find(a=>a.hash===link);
  (origin||$('heading')).focus({preventScroll:true});
  window.scrollTo({top:y,behavior:'instant'});
}
function jumpToResults(){
  const el=$('criteria').firstElementChild?$('criteria'):$('heading');
  $('heading').focus({preventScroll:true});
  el.scrollIntoView({block:'start'});
}
function backToSearch(){
  $('q').focus({preventScroll:true});
  filters.scrollIntoView({block:'start'});
}
function show(next,focus=false){
  if(next==='mine' && view==='detail' && previousBrowse?.view==='mine'){returnToBrowse();return;}
  if(next==='mine')rememberBrowse();
  removeLink();notice();
  view=next;anchor=day;picked='';quantity=12;firstIdea=0;randomKey='';
  if(next==='mine'){
    const first=all.find(e=>saved.has(e.key));
    if(first)anchor=first.date;
  }
  if(['today','tomorrow','week','weekend','nextWeekend','month','soon'].includes(next)){
    if(control('date').value && lastQuery.date)$('q').value='';
    control('date').value='';delete lastQuery.date;
  }
  if(next==='regular')control('repeat').value='';
  render();
  if(focus)focusBoard();
}
function focusBoard(){
  const el=$('context').firstElementChild||(!filters.hidden?$('views'):$('heading'));
  el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView({block:'start'});
}
function drawMap(rows,area){
  const counts=new Map();
  for(const e of rows){
    if(!counts.has(e.area))counts.set(e.area,new Set());
    counts.get(e.area).add(e.id);
  }
  for(const b of $('map-panel').querySelectorAll('[data-area]')){
    const id=b.dataset.area,n=counts.get(id)?.size||0,chosen=area===id||places.includes(id);
    b.disabled=false;b.setAttribute('aria-pressed',String(chosen));
    b.setAttribute('aria-label',areas[id]+' '+n+' activit'+(n===1?'y':'ies'));
    b.querySelector('.map-place-count,.area-count').textContent=' '+n;
    $('map-panel').querySelector('[data-map-shape="'+id+'"]')?.classList.toggle('is-selected',chosen);
  }
}
function calendar(rows,month){
  const start=month?anchor.slice(0,7)+'-01':monday(anchor);
  const stop=month?add(nextMonth(start,1),-1):add(start,6);
  const title=month?new Date(start).toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}):dateText(start).split(' ').slice(1,3).join(' ')+' – '+dateText(stop).split(' ').slice(1).join(' ');
  const counts=new Map();
  for(const e of rows)counts.set(e.date,(counts.get(e.date)||0)+1);
  const cells=[];
  if(month)for(let i=1;i<weekday(start);i++)cells.push('<span></span>');
  for(let d=start;d<=stop;d=add(d,1)){
    const n=counts.get(d)||0;
    const label=dateText(d);
    cells.push(`<button data-day="${d}" aria-pressed="${picked===d}" ${d===day?'aria-current="date"':''} ${d<day?'disabled':''}><strong><span class="visually-hidden">${days[weekday(d)-1]} </span>${+d.slice(8)}<span class="visually-hidden"> ${esc(label.split(' ').slice(2).join(' '))}, </span></strong><span>${n}<span class="visually-hidden"> ${n===1?'session':'sessions'}</span></span></button>`);
  }
  $('grid').innerHTML=`<div class="stepper"><button data-step="-1" aria-label="Previous ${month?'month':'week'}" ${start<=(month?day.slice(0,7)+'-01':monday(day))?'disabled':''}>←</button><strong>${title}</strong><button data-step="1" aria-label="Next ${month?'month':'week'}">→</button></div>
    <div class="cells">${days.map(d=>'<span>'+d.slice(0,3)+'</span>').join('')}${cells.join('')}</div>
    <p class="fine">Numbers below each date show how many sessions are listed. ${picked?'<button class="plain" id="unpick">Show all dates</button>':'Pick a day to see its activities.'}</p>`;
  return rows.filter(e=>picked?e.date===picked:between(e.date,start,stop));
}
function chips(f){
  const out=[];
  for(const [k,val] of Object.entries(f)){
    if(!val || Array.isArray(val))continue;
    let label=options[k]?.[val]||val;
    if(k==='date')label=dateText(val);
    if(k==='confirmed')label='Published only';
    if(k==='min'||k==='max')label=(k==='min'?'From £':'Up to £')+val;
    out.push([k,label]);
  }
  if(words.length)out.push(['words',words.join(' ')]);
  if(places.length)out.push(['areas',places.map(a=>areas[a]).join(', ')]);
  const size=out.filter(([k])=>searchMore.contains(control(k))).length;
  $('filter-count').textContent=size?'('+size+')':'';
  const orgChips=f.organisations.map(name=>'<button data-remove-org="'+esc(name)+'" aria-label="Remove '+esc(name)+'">'+esc(name)+' ×</button>').join('');
  const hash=serviceHash(),service=services.get(hash.slice('#service/'.length));
  const link=service?'<a href="/'+esc(hash)+'">View directory listing</a>':'';
  const label=esc(service||'Service');
  const scope=hash?'<div class="actions"><button id="clear-service" aria-label="Remove service filter for '+label+'">'+label+' ×</button>'+link+'</div>':'';
  return scope+orgChips+out.map(([k,v])=>'<button data-clear="'+k+'" aria-label="Remove '+esc(v)+'">'+esc(v)+' ×</button>').join('');
}
function emptyResults(mine,future,f){
  if(mine)return '<div class="empty"><h3>No saved activities for these dates</h3><p>Choose another week or save a date from the list.</p><button id="find-activity">Find an activity</button></div>';
  if(serviceHash() && !future.length)return '<div class="empty"><h3>No upcoming dates for this service</h3><p>There are no current dates linked to this listing.</p><button id="reset-view">Browse all activities</button></div>';
  // Offer a real match by relaxing only the date. Never silently widen access,
  // price, location or first-visit requirements.
  const limited=f.date || ['today','tomorrow','weekend','nextWeekend','week','month','soon'].includes(view);
  const options={...f,date:''};
  const match=limited && future.find(e=>matches(e,options) && (view!=='regular' || regular(e)));
  const change=match?'<p>There’s a match on '+esc(dateText(match.date))+'. Your other filters will stay on.</p><button id="other-days">Show matching dates</button>':
    '<p>Try removing one filter above or changing the area.</p><button id="edit-filters">Change filters</button>';
  return '<div class="empty"><h3>No matching activities</h3>'+change+' <button class="plain" id="reset-view">Clear all filters</button></div>';
}
// Suggestions use the same valid, matching sessions as the results. A different
// category for each pick gives a choice without repeating a weekly group.
function renderPicks(rows,sunday){
  const picks=[],seen=new Set();
  if(view==='upcoming' && !randomKey && !lowEnergy() && !$('criteria').querySelector('button:not([data-clear="area"])')){
    for(const event of rows){
      if(event.date>sunday)break;
      if(seen.has(event.category))continue;
      seen.add(event.category);
      picks.push(weeklyPick(event,['lilac','sky','peach'][picks.length],areas));
      if(picks.length===3)break;
    }
  }
  $('week-picks').hidden=!picks.length;
  $('pick-grid').innerHTML=picks.join('');
}
function render(){
  const now=Date.now();
  if(day!==today(now))refresh();
  const mine=view==='mine',map=view==='map',detail=view==='detail';
  const f=prefs();
  const upcoming=all.filter(e=>(e.at===null || e.at>now) && (!e.deadline || Date.parse(e.deadline)>now));
  const savedRows=upcoming.filter(e=>saved.has(e.key));
  // Apply the same scope to suggestions, organisation counts and the map.
  // Even a stale or malformed link must never show unrelated sessions.
  const scope=!mine && !detail?serviceHash():'';
  const resourceId=scope.slice('#service/'.length);
  const future=scope?upcoming.filter(e=>e.service?.id===resourceId):upcoming;
  const omitted=saved.size-savedRows.length;
  let title=views[view]||'Upcoming',help='';
  const weekend=add(monday(day),view==='nextWeekend'?12:5);
  const sunday=add(weekend,1),tomorrow=add(day,1);
  function onDate(e){
    if(view==='today'||view==='tomorrow')return e.date===(view==='today'?day:tomorrow);
    if(view==='weekend'||view==='nextWeekend')return between(e.date,weekend,sunday);
    return true;
  }
  const noOrg={...f,organisations:[]};
  const matching=mine || detail?[]:future.filter(e=>onDate(e) && matches(e,noOrg));
  let rows=mine?savedRows:detail?future.filter(e=>e.key===shared):f.organisations.length?matching.filter(e=>matchesOrganisation(e,f.organisations)):matching;
  if(view==='nextWeekend')title='Next weekend';
  if(view==='regular'){
    const seen=new Set();
    rows=rows.filter(e=>regular(e) && !seen.has(e.id) && seen.add(e.id));
    title='Build a routine';
    help='<p>One result per group. Open the details to save more dates that work for you.</p>';
  }
  if(view==='soon'){
    rows=rows.filter(e=>soon(e,now,travel));
    title='Starting in the next three hours';
    help='<p>Only published drop-ins, with five minutes to join online. Check your journey before leaving.</p><label>Time to get there <select id="travel">'+[15,30,45,60,90].map(n=>'<option '+(travel===n?'selected':'')+' value="'+n+'">'+n+' minutes</option>').join('')+'</select></label>';
  }
  if(mine){
    title='My activities';
    help='<div class="row"><h2>My week</h2><button class="plain" id="browse">Back to activities</button></div><p>Saved on this browser. Check the details before you leave. Saving a date doesn’t book a place.</p>';
    if(omitted)help+='<p>'+omitted+' saved date(s) are past, cancelled or no longer listed. <button class="plain" id="prune">Remove unavailable dates</button></p>';
    if(savedRows.length)help+='<label>Go to a saved week <select id="jump-week"><option value="">Choose a week</option>'+[...new Set(savedRows.map(e=>monday(e.date)))].map(d=>'<option value="'+d+'">'+dateText(d)+'</option>').join('')+'</select></label>';
  }
  if(detail){
    title='Activity details';
    help='<button id="browse" class="plain">← '+(previousBrowse?.view==='mine'?'Back to my activities':previousBrowse?.service?'Back to service activities':previousBrowse?'Back to activities':'Browse all activities')+'</button>';
    if(!rows.length){
      const id=shared.split('@')[0],e=catalogue.get(id),next=series.get(id)?.find(r=>!r.at||r.at>now);
      help+='<p>This date has passed or is no longer listed. '+(e?'<a rel="noreferrer" href="'+esc(e.url)+'">Check '+esc(e.name)+'</a>. ':'')+(next?'<a href="'+permalink(next)+'">See the next listed date</a>':'')+'</p>';
    }
  }
  $('workspace').classList.toggle('solo',mine||detail);
  $('energy-options').hidden=!lowEnergy()||mine||detail;
  $('organisations').hidden=mine||detail;
  if(!mine && !detail){
    const start=view==='month'?anchor.slice(0,7)+'-01':monday(anchor);
    const stop=view==='month'?add(nextMonth(start,1),-1):add(start,6);
    const available=matching.filter(e=>{
      if(view==='month'||view==='week')return picked?e.date===picked:between(e.date,start,stop);
      if(view==='regular')return regular(e);
      if(view==='soon')return soon(e,now,travel);
      return true;
    });
    orgs.update(future,available);
  }
  filters.hidden=mine||detail;
  $('views').hidden=mine||detail;
  $('map-panel').hidden=!map;
  if(map)drawMap(future.filter(e=>matches(e,{...f,area:'',areas:[]})),f.area);
  $('grid').innerHTML='';
  if(['month','week','mine'].includes(view)){
    rows=calendar(rows,view==='month');
    if(!mine)title=picked?dateText(picked):view==='month'?'Activities in the selected month':'Activities in the selected week';
  }
  plan=mine?rows:[];
  if(mine)help+='<div class="actions"><button id="print-week" '+(!plan.length?'disabled':'')+'>Print plan</button><button id="download-week" '+(!plan.length?'disabled':'')+'>Download plan (.ics)</button><button id="clear-plan" class="plain" '+(!saved.size?'disabled':'')+'>Delete all</button></div>';
  if(randomKey){
    rows=rows.filter(e=>e.key===randomKey);
    title='One idea for you';help+='<button class="plain" id="all-matches">See all matches</button>';
  }
  $('context').innerHTML=help;
  $('criteria').innerHTML=mine||detail?'':chips(f);
  renderPicks(rows,sunday);
  $('saved-count').textContent=savedRows.length;
  for(const b of $('views').children)b.setAttribute('aria-pressed',String(view===b.dataset.view));
  $('mine').setAttribute('aria-pressed',String(mine));
  $('small').setAttribute('aria-pressed',String(f.comfort==='small'));
  if(lowEnergy())$('other-options').open=true;
  $('soon').setAttribute('aria-pressed',String(view==='soon'));
  visible=rows;
  $('heading').textContent=title;
  const count=new Set(rows.map(e=>e.id)).size;
  $('total').textContent=count+(count===1?' listing':' listings')+(rows.length!==count?' · '+rows.length+' sessions':'');
  const groupable=!mine && !detail && rows.length>count;
  $('group-dates').hidden=!groupable;
  $('group-dates').textContent=groupDates?'Show every date':'Group repeat dates';
  if(groupDates && groupable){
    const seen=new Set();
    rows=rows.filter(e=>!seen.has(e.id) && seen.add(e.id));
    $('total').textContent+=' · first matching date shown';
  }
  const summary=rows.length?'Show '+rows.length.toLocaleString('en-GB')+(rows.length===1?' result':' results'):'View options';
  $('jump-results').textContent=summary;
  $('apply').textContent=summary;
  $('back-filters').hidden=$('back-search').hidden=mine||detail;
  for(const b of $('quick-filters').children)b.setAttribute('aria-pressed',String(f[b.dataset.quick]===b.value));
  priceCheck();
  const requirements={...f,date:''};
  // Keep saved plans complete for printing. When browsing, page through
  // small sets without losing any results or changing the selected filters.
  const simple=lowEnergy()&&!mine&&!detail;
  if(simple && view==='upcoming' && !f.comfort && !f.booking && rows.length>1){
    const rank=e=>e.booking==='drop'?0:matches(e,{comfort:'small'})?1:2;
    rows.sort((a,b)=>a.date.localeCompare(b.date)||rank(a)-rank(b));
  }
  const start=simple?Math.min(firstIdea,3*Math.max(0,Math.floor((rows.length-1)/3))):0;
  if(simple)firstIdea=start;
  const displayed=mine?rows:rows.slice(start,simple?start+3:quantity);
  $('previous-ideas').hidden=start===0;
  $('more').textContent=simple?'Next activities':'Show more activities';
  $('more').hidden=start+displayed.length>=rows.length;
  if(simple){
    $('total').textContent=rows.length>3?'Showing '+(start+1)+'–'+(start+displayed.length)+' of '+rows.length.toLocaleString('en-GB'):'';
    if(view==='upcoming'&&!f.comfort&&!f.booking&&rows.length>1)$('total').textContent+=
      (rows.length>3?' · ':'')+'Drop-ins first each day';
    $('jump-results').textContent=rows.length?'See suggestions':'View options';
  }
  let previous='';
  $('results').innerHTML=displayed.map(e=>{
    const line=e.date!==previous && !detail?'<p class="divider">'+dateText(e.date)+'</p>':'';
    previous=e.date;
    const other=mine?[]:(series.get(e.id)||[]).filter(r=>r.key!==e.key && (!r.at || r.at>now) &&
      (!r.deadline || Date.parse(r.deadline)>now) && (detail || matches(r,requirements)));
    const clash=mine && e.at && rows.some(r=>r.key!==e.key && r.at && (e.at===r.at || e.at<r.finish && r.at<e.finish));
    return line+card(e,{areas,saved,open:detail,other,clash});
  }).join('') || (detail?'':emptyResults(mine,future,f));
}

function resetFilters(){
  clearService();
  for(const el of filters.elements){
    if(el.type==='checkbox')el.checked=false;
    else if(['INPUT','SELECT'].includes(el.tagName))el.value='';
  }
  groupDates=false;orgs.selected.clear();words=[];places=[];lastQuery={};near=false;queryOrg='';queryAreas=false;
}
function edit(){
  randomKey='';quantity=12;firstIdea=0;notice();
  if(view==='detail'||view==='mine')show('upcoming');else render();
}
function setFilter(name){
  const value=control(name).value;
  if(name==='area'){window.NavLocal?.choose(value);if(queryAreas)$('q').value='';places=[];queryAreas=false;near=false;}
  if(Object.hasOwn(lastQuery,name))$('q').value='';
  delete lastQuery[name];
  // A chosen date and a weekday are two ways to specify when to go.
  if(name==='date' && value){control('day').value='';delete lastQuery.day;}
  if(name==='day' && value){control('date').value='';delete lastQuery.date;picked='';}
  if((name==='date' && value) || (name==='day' && value && ['today','tomorrow','weekend','nextWeekend'].includes(view)) ||
    (name==='repeat' && view==='regular'))show('upcoming');
  else edit();
}
function priceCheck(){
  const min=control('min'),max=control('max');
  let message='';
  if(!$('date').validity.valid)message='Choose today or a future date.';
  else if(!min.validity.valid || !max.validity.valid)message='Enter a price of £0 or more, using up to two decimal places.';
  else if(min.value && max.value && +min.value>+max.value)message='The minimum price must be less than or equal to the maximum.';
  else if(+min.value>0 && control('cost').value==='free')message='For free activities, remove the minimum price.';
  else if(max.value && +max.value===0 && control('cost').value==='paid')message='For paid activities, choose a maximum above £0.';
  $('price-warning').hidden=!message;
  $('price-warning').textContent=message;
  $('apply').disabled=!!message;
  return !message;
}
// Changes preview the number of matches. Cancel and Escape restore the
// original controls and dates, including a search that was typed by hand.
let beforeFilters;
function openFilters(){
  const controls=Array.from(filters.querySelectorAll('input,select'),el=>[el,el.value,el.checked]);
  beforeFilters={controls,view,anchor,picked,quantity,randomKey,lastQuery:{...lastQuery}};
  openDialog(searchMore);searchMore.querySelector('.filter-body').scrollTop=0;
}
function leaveFilters(apply=false){
  if(apply && !priceCheck()){($('date').validity.valid?control('min'):$('date')).focus();return;}
  if(!apply){
    for(const [el,value,checked] of beforeFilters.controls){el.value=value;el.checked=checked;}
    ({view,anchor,picked,quantity,randomKey,lastQuery}=beforeFilters);
    render();
  }
  searchMore.close();
  if(apply)jumpToResults();
}
filters.addEventListener('reset',e=>{e.preventDefault();resetFilters();window.NavLocal?.choose('');show('upcoming');});
filters.addEventListener('change',e=>{
  if(e.target.name && e.target.type!=='number')setFilter(e.target.name);
});
filters.addEventListener('input',e=>{
  if(e.target.type==='number')setFilter(e.target.name);
});
searchMore.addEventListener('cancel',e=>{e.preventDefault();leaveFilters();});
filters.addEventListener('submit',ev=>{
  ev.preventDefault();
  if(searchMore.open){leaveFilters(true);return;}
  for(const [k,v] of Object.entries(lastQuery))if(control(k)?.value===v)control(k).value='';
  if(queryAreas)places=[];
  if(queryOrg)orgs.selected.delete(queryOrg);
  // Match full organiser names before interpreting e.g. "Sport in Mind" as
  // a sport or "Age UK" as a pair of common words.
  let text=$('q').value.trim().replace(/\s+/g,' ');
  const exact=organisationNames.get(text.toLowerCase().replace(/[.?!]+$/,''));
  const brand=text.match(/\b(sport in mind|age uk|goodgym|foodcycle|parkrun|caas|mind)\b/i);
  queryOrg=exact || (brand && organisationNames.get(brand[0].toLowerCase())) || '';
  if(queryOrg){
    orgs.selected.clear();orgs.selected.add(queryOrg);
    text=exact?'':text.replace(brand[0],' ');
  }
  const {view:requested,words:terms,near:local,areas:multiple,...values}=parse(text,day,namedLocalAreas);
  words=terms;lastQuery=values;near=local;queryAreas=!!multiple;
  if(multiple){places=multiple;control('area').value='';}
  if(values.area)places=[];
  if(values.day)control('date').value='';
  if(values.date)control('day').value='';
  if(values.max && +values.max<+control('min').value)control('min').value='';
  if(values.cost==='free')control('min').value='';
  if(values.cost==='paid' && control('max').value==='0')control('max').value='';
  for(const [k,v] of Object.entries(values))control(k).value=v;
  show(requested==='next'?'week':requested||'upcoming');
  if(requested==='next'){anchor=add(day,7);render();}
  if(near && !control('area').value && !places.length){
    notice('Choose an area to narrow these matches. We don’t track your location.');control('area').focus();
  }else jumpToResults();
});
$('guided').addEventListener('change',()=>{
  $('destinations').hidden=guided.elements.travel.value!=='choose';
});
guided.addEventListener('submit',event=>{
  if(event.submitter?.value!=='go' || guided.elements.travel.value!=='choose')return;
  if(!new FormData(guided).getAll('places').length){
    event.preventDefault();const el=$('destinations').querySelector('input');
    el.setCustomValidity('Select an area, or choose Any area above.');el.reportValidity();el.setCustomValidity('');
  }
});
function openDialog(dialog){
  dialog.returnValue='';dialog.showModal();
}
// The same form keeps the same answers when moving between questions.
let stepIndex=0;
function guideStep(index){
  const steps=[...guided.querySelectorAll('#questions label'),guided.elements.travel.closest('label')];
  const simple=lowEnergy();
  stepIndex=Math.max(0,Math.min(index,steps.length-1));
  steps.forEach((label,i)=>{label.hidden=simple&&i!==stepIndex;});
  const last=stepIndex===steps.length-1;
  $('destinations').hidden=(simple&&!last)||guided.elements.travel.value!=='choose';
  $('guide-back').hidden=!simple||!stepIndex;
  $('guide-next').hidden=!simple||last;
  guided.querySelector('[value="go"]').hidden=simple&&!last;
  if(simple)steps[stepIndex].querySelector('select').focus();
}
const diary=$('diary');
function currentDate(key){
  const row=byKey.get(key),now=Date.now();
  if(row && row.date>=today(now) && (!row.at || row.at>now) && (!row.deadline || Date.parse(row.deadline)>now))return row;
  diary.close();
  refresh();render();notice('That date or its booking deadline has passed. Please choose another date.');
  $('heading').focus();
}
function diaryMode(live){
  $('diary-live').setAttribute('aria-pressed',String(live));
  $('diary-once').setAttribute('aria-pressed',String(!live));
  $('subscribe').hidden=!live;
  $('one-off').hidden=live;
}
function subscription(){
  const e=currentDate(diary.dataset.key);
  if(!e)return;
  const id=$('diary-neutral').checked?e.neutralFeedId:e.feedId;
  const seriesLink=$('diary-scope').value==='all';
  const file=id+'-'+(seriesLink?'all':e.date)+'.ics';
  const address=new URL('/whats-on/feeds/'+file,location.origin).href;
  $('feed-url').value=address;
  $('feed-open').href=address.replace(/^https?:/,'webcal:');
  $('feed-feedback').textContent='';
  $('feed-duration').hidden=!(seriesLink?series.get(e.id):[e]).some(r=>r.at&&!r.finish);
}
$('diary-live').addEventListener('click',()=>diaryMode(true));
$('diary-once').addEventListener('click',()=>diaryMode(false));
$('diary-neutral').addEventListener('change',subscription);
$('diary-scope').addEventListener('change',subscription);
$('feed-url').addEventListener('click',event=>event.target.select());
$('feed-copy').addEventListener('click',async()=>{
  if(!currentDate(diary.dataset.key))return;
  const input=$('feed-url'),url=input.value;
  try{
    await navigator.clipboard.writeText(url);
    if(url===input.value){
      $('feed-feedback').textContent='Link copied. Paste it into your calendar to subscribe.';
      $('feed-how').open=true;
    }
  }catch{
    input.focus();input.select();
    $('feed-feedback').textContent='Copy the selected link and paste it into your calendar.';
    $('feed-how').open=true;
  }
});
function openDiary(key){
  const e=currentDate(key);
  if(!e)return;
  diary.dataset.key=key;
  $('diary-name').textContent=e.name;
  $('diary-when').textContent=dateText(e.date)+(e.at?' · '+timeLabel(e)+' UK time':'');
  $('diary-where').textContent=e.venue;
  $('diary-notes').textContent=e.notes||'';
  $('diary-notes').hidden=!e.notes;
  $('diary-web-help').hidden=!e.at;
  $('diary-status').textContent=!e.at?'Check the time with the organiser. This adds a date-only reminder and leaves your day free.':
    e.status==='check'?'Check the date and time with the organiser before making plans.':
    e.confirmed?'The organiser has published this date. Check availability before you go.':'Check first. This date follows the usual timetable and may change.';
  $('duration-label').hidden=!e.at || !!e.finish;
  $('duration').value='60';
  $('diary-neutral').checked=false;
  for(const button of diary.querySelectorAll('[data-provider]'))button.hidden=!e.at;
  $('diary-scope').value='date';
  $('scope-label').hidden=!regular(e);
  $('feed-how').open=false;
  diaryMode(true);subscription();
  openDialog(diary);
  diary.scrollTop=0;
}
$('diary-close').addEventListener('click',()=>diary.close());
diary.addEventListener('click',event=>{
  const button=event.target.closest('#diary-ics,[data-provider]');
  if(!button)return;
  const e=currentDate(diary.dataset.key);
  if(!e)return;
  const hold=calendarHold(e,Number($('duration').value),$('diary-neutral').checked);
  if(button.id==='diary-ics')download([hold],'activity-'+e.date);
  else window.open(diaryLink(hold,button.dataset.provider),'_blank','noopener,noreferrer');
  diary.close();
});
$('finder').addEventListener('close',()=>{
  if($('finder').returnValue!=='go')return;
  resetFilters();
  const data=new FormData(guided);
  for(const k of ['category','day','time','comfort','cost'])control(k).value=data.get(k);
  if(data.get('travel')==='home')control('mode').value='online';
  if(data.get('travel')==='choose')places=data.getAll('places');
  if(places.length===1){control('area').value=places.pop();window.NavLocal?.choose(control('area').value);}
  show('upcoming');$('heading').focus();
});
$('delete-plan').addEventListener('close',()=>{
  if($('delete-plan').returnValue!=='yes')return;
  saved.clear();persist();render();notice('All saved dates removed.');$('heading').focus();
});
function updateSaved(key,source){
  const e=byKey.get(key);
  if(!e){notice('That date is no longer listed.');return;}
  if(!saved.has(key) && ((e.at && e.at<=Date.now()) || (e.deadline && Date.parse(e.deadline)<=Date.now()))){refresh();render();notice('That start time has passed.');return;}
  if(saved.has(key))saved.delete(key);else saved.add(key);
  persist();
  if(view==='mine'){render();$('heading').focus();}
  else{
    for(const b of document.querySelectorAll('[data-save]'))if(b.dataset.save===key){
      b.setAttribute('aria-pressed',String(saved.has(key)));b.textContent=saved.has(key)?'Saved ✓':b.classList.contains('save')?'+ Save':'Save';
      b.classList.toggle('just-saved',saved.has(key));
      b.setAttribute('aria-label',b.textContent+' '+e.name+' on '+dateText(e.date)+' '+(e.start||''));
    }
    $('saved-count').textContent=all.filter(r=>saved.has(r.key)).length;
  }
  const message=saved.has(key)?'Saved in My activities. Check joining details before you go.':'Removed from My activities.';
  if(!window.NavLocal?.feedback)notice(message);
  else{
    notice();
    const undo=()=>{if(!saved.has(key))updateSaved(key,source);};
    window.NavLocal.feedback(message,saved.has(key)?null:undo,source?.isConnected?source:$('heading'));
  }
}
function dateSwitch(fn,selector){
  fn();quantity=12;firstIdea=0;randomKey='';render();
  const target=document.querySelector(selector);
  if(target && !target.disabled)target.focus({preventScroll:true});
  else $('heading').focus({preventScroll:true});
}
$('workspace').addEventListener('change',event=>{
  if(event.target.id==='travel'){travel=Number(event.target.value);dateSwitch(()=>{},'#travel');}
  if(event.target.id==='jump-week' && event.target.value)dateSwitch(()=>{anchor=event.target.value;picked='';},'#jump-week');
});
document.addEventListener('click',async event=>{
  const shape=event.target.closest('[data-map-shape]');
  const b=event.target.closest('button')||shape;
  if(!b)return;
  const {view:next,area,mapShape,step,day:date,clear,save,copy,correct,export:key}=b.dataset;
  if(next){show(next);return;}
  if(b.dataset.quick){
    const name=b.dataset.quick,el=control(name);
    el.value=el.value===b.value?'':b.value;
    if(name==='cost' && el.value==='free' && +control('min').value>0){
      control('min').value='';delete lastQuery.min;
    }
    setFilter(name);return;
  }
  if(area||mapShape){
    const id=area||mapShape;
    control('area').value=control('area').value===id?'':id;
    setFilter('area');return;
  }
  if(step){
    dateSwitch(()=>{anchor=view==='month'?nextMonth(anchor,+step):add(anchor,7*step);picked='';},'[data-step="'+step+'"]');return;
  }
  if(date){dateSwitch(()=>{picked=picked===date?'':date;},'[data-day="'+date+'"]');return;}
  if(save){updateSaved(save,b);return;}
  if(b.dataset.removeOrg){
    if(b.dataset.removeOrg===queryOrg){queryOrg='';$('q').value='';}
    orgs.selected.delete(b.dataset.removeOrg);edit();$('heading').focus();return;
  }
  if(b.dataset.byOrg){
    if(view==='detail' || view==='mine')resetFilters();
    if(queryOrg){queryOrg='';$('q').value='';}
    orgs.selected.clear();orgs.selected.add(b.dataset.byOrg);edit();$('heading').focus();return;
  }
  if(clear){
    if(clear==='words'){words=[];$('q').value='';}
    else if(clear==='areas'){places=[];if(queryAreas)$('q').value='';queryAreas=false;}
    else if(clear==='confirmed')control(clear).checked=false;
    else control(clear).value='';
    if(clear==='area')window.NavLocal?.choose('');
    if(Object.hasOwn(lastQuery,clear))$('q').value='';
    delete lastQuery[clear];edit();$('heading').focus();return;
  }
  if(key){openDiary(key);return;}
  if(copy||b.dataset.copyAddress){
    const e=byKey.get(copy||b.dataset.copyAddress);
    if(!e)return;
    const value=copy?new URL(permalink(e),location.href).href:e.venue;
    const label=copy?'Link':'Address';
    try{
      await navigator.clipboard.writeText(value);
      b.textContent=label+' copied';
      window.NavLocal?.feedback(label+' copied.',null,b);
      clearTimeout(b.resetLabel);
      b.resetLabel=setTimeout(()=>{b.textContent=copy?'Copy link':'Copy address';},3500);
    }catch{
      const input=document.createElement('input');input.value=value;input.readOnly=true;
      input.setAttribute('aria-label',label+' to copy');b.after(input);input.select();
      input.addEventListener('blur',()=>input.remove(),{once:true});
    }
    return;
  }
  if(correct){
    const e=byKey.get(correct);
    if(!$('resource-suggestion-success').hidden)$('resource-suggestion-another').click();
    $('suggest').click();$('suggest-kind').value='Change';
    $('resource-suggestion-name').value=e.name.slice(0,90);
    $('event-report-date').value=e.date;
    $('resource-suggestion-area').value=e.area;
    $('resource-suggestion-website').value=e.url;
    $('resource-suggestion-description').value=dateText(e.date)+' — ';
    $('resource-suggestion-description').focus();return;
  }
  switch(b.id){
    case 'guide':openDialog($('finder'));guideStep(0);break;
    case 'guide-next':guideStep(stepIndex+1);break;
    case 'guide-back':guideStep(stepIndex-1);break;
    case 'energy-options':{
      const expanded=document.body.classList.toggle('extra-search');
      $('organisations').open=expanded;
      b.setAttribute('aria-expanded',String(expanded));
      b.textContent=expanded?'Fewer search options':'More search options';break;
    }
    case 'mine':
      if(view==='mine')returnToBrowse();else show('mine',true);
      break;
    case 'find-activity':case 'browse':returnToBrowse();break;
    case 'clear-service':clearService();edit();jumpToResults();break;
    case 'reset-view':resetFilters();window.NavLocal?.choose('');show('upcoming',true);break;
    case 'other-days':
      control('date').value='';delete lastQuery.date;$('q').value='';
      show(view==='regular'?'regular':'upcoming');jumpToResults();break;
    case 'edit-filters':case 'open-filters':
      openFilters();break;
    case 'apply':leaveFilters(true);break;
    case 'close-filters':leaveFilters();break;
    case 'reset-more':
      for(const el of searchMore.querySelectorAll('input,select')){
        if(el.type==='checkbox')el.checked=false;
        else el.value='';
        if(Object.hasOwn(lastQuery,el.name))$('q').value='';
        delete lastQuery[el.name];
      }
      edit();break;
    case 'group-dates':groupDates=!groupDates;quantity=12;firstIdea=0;render();break;
    case 'jump-results':jumpToResults();break;
    case 'back-filters':case 'back-search':backToSearch();break;
    case 'small':control('comfort').value=control('comfort').value==='small'?'':'small';setFilter('comfort');break;
    case 'soon':show(view==='soon'?'upcoming':'soon',true);break;
    case 'surprise':{
      randomKey='';render();
      const pool=visible.filter(e=>e.confirmed);
      if(!pool.length){
        notice('No published dates match these choices. Try a wider search to get a surprise.');$('notice').scrollIntoView({block:'nearest'});break;
      }
      randomKey=pool[Math.floor(Math.random()*pool.length)].key;render();$('heading').focus();break;
    }
    case 'all-matches':randomKey='';render();$('heading').focus();break;
    case 'previous-ideas':firstIdea=Math.max(0,firstIdea-3);render();jumpToResults();break;
    case 'more':{
      if(lowEnergy()){firstIdea+=3;render();jumpToResults();break;}
      const pos=quantity;quantity+=12;render();
      const card=$('results').querySelectorAll('article')[pos];
      if(card){card.tabIndex=-1;card.focus();}break;
    }
    case 'unpick':picked='';render();$('heading').focus();break;
    case 'print-week':window.print();break;
    case 'download-week':download(plan,'my-week-'+monday(anchor));break;
    case 'clear-plan':openDialog($('delete-plan'));break;
    case 'prune':saved=new Set(all.filter(e=>saved.has(e.key)).map(e=>e.key));persist();render();$('heading').focus();break;
  }
});
function route(event){
  const match=location.hash.match(/^#event\/([a-z0-9-]+)\/(\d{4}-\d\d-\d\d)$/);
  if(match){
    const from=event?.oldURL?new URL(event.oldURL).hash:'';
    if(event)rememberBrowse(from.startsWith('#service/')?from:'',true);
    shared=match[1]+'@'+match[2];view='detail';randomKey='';render();$('heading').focus();
  }
  else if(['#today','#weekend','#free-weekend','#free-weekend-all','#saved'].includes(location.hash)){
    const intent=location.hash.slice(1);
    history.replaceState(history.state,'',location.pathname);
    resetFilters();
    if(intent!=='free-weekend-all')control('area').value=window.NavLocal?.area()||'';
    if(intent.startsWith('free-weekend'))control('cost').value='free';
    show(intent==='saved'?'mine':intent==='today'?'today':'weekend',true);
  }
  else if(view==='detail')returnToBrowse();
  else{
    render();
    if(serviceHash())jumpToResults();
  }
}
window.addEventListener('hashchange',route);
// Returning from Saved can restore a frozen calendar without a storage event.
// Keep a tab-only plan intact if the browser has blocked reading or writing.
function syncSaved(){
  if(!persistent)return;
  if(readSaved())render();
  if(!persistent)notice();
}
window.addEventListener('pageshow',event=>{if(event.persisted)syncSaved();});
window.addEventListener('storage',ev=>{
  if(ev.key===storageKey || ev.key===null)syncSaved();
});
function expire(){
  if(document.hidden)return;
  const now=Date.now();
  if(day!==today(now) || all.some(e=>e.at && e.at<=now || e.deadline && Date.parse(e.deadline)<=now) || view==='soon'){
    refresh();render();
  }
}
document.addEventListener('visibilitychange',expire);setInterval(expire,60000);
// Use the homepage's area as a starting point. It is a normal removable
// filter from here on and must not be reapplied when someone clears it.
if(location.hash.startsWith('#area-')){
  const area=location.hash.slice(6);
  if(Object.hasOwn(areas,area)){control('area').value=area;window.NavLocal?.choose(area);}
  history.replaceState(history.state,'',location.pathname);
}else if(!serviceHash()&&!location.hash.startsWith('#event/')){
  control('area').value=window.NavLocal?.area()||'';
}
notice();route();
