const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 close:'M5 5l14 14M5 19 19 5',plus:'M12 4v16M4 12h16',check:'M4 12l5 5L20 6',menu:'M3 5h18M3 12h18M3 19h18',bookmark:'M5 3h14v18l-7-4-7 4Z',list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',down:'M6 9l6 6 6-6',copy:'M8 8h12v13H8zM4 16H3V3h12v1',upload:'M3 15v6h18v-6M12 16V3m-5 5 5-5 5 5',
 area:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 crisis:'M12 2 23 21H1zM12 9v5m0 3v.2',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
 battery:'M1 5h19v14H1zm22 4v6M6 9v2m9-2v2m-7 5q2.5-4 5 0',heart:'M12 21C-11 6 10-2 12 7 15-2 35 6 12 21Z',people:'M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-2q0-5 7-5t7 5v2ZM17 5q6 4 0 7m2 3q3 1 3 6',phone:'M3 3q-2 13 14 18l4-1v-4l-5-2-2 2q-5-2-6-6l2-2-2-5Z',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 8l-2 6-6 2 2-6Z',settings:'M2 6h6m6 0h8M2 18h10m6 0h4M8 3h6v6H8zM12 15h6v6h-6Z'};
const artwork={
 home:'<path fill="#ffb6c7" d="M3 12v9h17v-9L12 5Z"/><path fill="#ffd571" d="m1 11 11-9 11 9-2 2-9-7-9 7Z"/><path fill="white" d="M10 21v-7h4v7Z"/>',
 search:'<path fill="#d5bff6" d="m14 16 6 6 2-2-6-6Z"/><circle cx="10" cy="10" r="8" fill="#dac3ff"/><path d="M6 10q0-4 4-4" stroke="white"/>',
 calendar:'<path fill="white" d="M2 4h18v16H2Z"/><path fill="#ffaaba" d="M2 4h18v5H2Z"/><path d="M6 2v4m9-4v4M5 13h1m3 0h1m-5 3h1"/><path fill="#e1f568" d="m18 10 1.8 4 4.2.5-3 3 1 4-4-2-4 2 1-4-3-3 4.2-.5Z"/>',
 pin:'<path d="m9 15-7 7"/><path d="m14 2 8 8-2 2-2-1-4 5v3l-1 1L4 11l1-1 3 .1L13 6l-1-2Z" fill="#ff815f"/><path d="m13 6 5 5m-10-1 6 6"/>',
 book:'<path fill="#b6ddf8" d="m1 4 6-1 10 2 6-1v16l-6 1-10-2-6 1Z"/><path d="M7 3v16M17 5v16M10 8l4 1m-4 3 4 1"/>',
 rainbow:'<path fill="#ff9088" d="M1 19C1 0 23 0 23 19Z"/><path fill="#ffd26a" d="M4 19C4 5 20 5 20 19Z"/><path fill="#a5d9fc" d="M7 19C7 10 17 10 17 19Z"/><path fill="white" d="M10 19q2-6 4 0Z"/>',
 sun:'<circle cx="12" cy="12" r="6" fill="#ffda58"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 star:'<path fill="#ffcf70" d="m12 1 3.3 6.8L23 9l-5.5 5.3L19 22l-7-3.7L5 22l1.5-7.7L1 9l7.7-1.2Z"/>'};
function icon(k,px=22){return `<svg class="ico i-${k}" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${artwork[k]?1.5:1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${artwork[k]||'<path d="'+(paths[k]||paths.compass)+'"/>'}</svg>`}

import {add,monday,occurrences,today,dateText,weekday,instant} from './whats-on/dates.js'
import {api,unpack,areas,areaLabel} from '../public/community/core.js'
import {noticeArt} from '../public/community/notice-art.js'
import {noticeEvent} from 'board-events'
import {serviceNotice,unresolvedSourceNotice} from '../navigator/shared.mjs'

const $=id=>document.getElementById(id)
const local=window.NavLocal
const records=JSON.parse($('catalogue').textContent)
const shortDay=day=>new Date(day).toLocaleDateString('en-GB',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'})
const area=$('local-area')
for(const [id,label] of Object.entries(areas))area.add(new Option(label,id))
area.value=local.area()
let notices,boardError=false,services,serviceError=false,pendingServices=false,loading=false
let rows=[],day='',nextRefresh,refreshTimer
const savedView=()=>location.hash==='#saved'
const bar=(i,title,href,label)=>'<div class="section-bar"><h2>'+icon(i,33)+'<span>'+title+'</span></h2><a class="more-link" href="'+href+'">'+label+'</a></div>'
const empty=message=>'<div class="empty dashed-box"><p>'+message+'</p></div>'
const tags={small:'Start small',beginner:'Beginners welcome',alone:'Come on your own',observe:'You can just watch',together:'Bring someone',quiet:'Quiet or sensory provision',wheelchair:'Wheelchair access'}
function badges(e){
  const money=e.price===0?'Free':e.price!=null?'£'+Number(e.price).toLocaleString('en-GB',{minimumFractionDigits:e.price%1?2:0}):e.cost||'Check cost'
  const comfort=(e.tags||[]).filter(t=>Object.hasOwn(tags,t)).slice(0,2).map(t=>[tags[t],'lavender'])
  const chips=[[money,e.price===0?'mint':'paper'],[({drop:'Drop in',book:'Book first'})[e.booking],'sky'],...comfort,[!e.confirmed?'Check first':'','apricot']]
  return '<div class="badges">'+chips.filter(([text])=>text).map(([text,c])=>'<span class="badge '+c+'">'+esc(text)+'</span>').join('')+'</div>'
}
function eventCard(e,illustrated=false){
  const [weekday,date,month]=shortDay(e.date).replace(',','').split(' ')
  const time=(e.start||'Check time')+(e.start&&e.end?'–'+e.end:'')
  const place=e.mode==='online'?'Online':(e.venue?.split(',')[0]||e.org||'')
  const region=areas[e.area]||'Wider London'
  const showArea=e.mode!=='online'&&(savedView()||e.area!==area.value)
  const art=illustrated?'<span class="event-art" aria-hidden="true">'+local.illustration(e.category,e.name)+'</span>':
    '<div class="date-block"><span>'+weekday+'</span><b>'+date+'</b><span>'+month+'</span></div>'
  return `<article class="entry event-entry">${art}<div class="entry-copy">
    <div class="when">${icon('clock',16)} ${illustrated&&e.date!==day?shortDay(e.date)+' · ':''}${esc(time)}</div>
    <h3><a href="/whats-on/#event/${esc(e.id)}/${e.date}">${esc(e.name)}</a></h3>
    <p class="venue">${icon('area',16)}<span>${esc([place,showArea?region:''].filter(Boolean).join(' · '))}</span></p>
    ${badges(e)}</div></article>`
}
// Always create the interactive buttons as elements, without putting titles in HTML attributes.
function fill(id,html,items=[],kind='event'){
  const target=$(id)
  const old=target.contains(document.activeElement)?document.activeElement:null
  const prior=[...target.querySelectorAll('button,a')]
  target.innerHTML=html
  target.querySelectorAll('article.entry').forEach((card,i)=>{
    const item=items[i]
    const button=kind==='event'?local.saveButton(kind,item.key,item.name,Math.min(item.at??Infinity,item.deadline?Date.parse(item.deadline):Infinity)):
      local.saveButton(kind,item.id,item.name||item.title,item.expiresAt)
    card.append(button)
  })
  if(old){
    const now=[...target.querySelectorAll('button,a')]
    const next=now.find(b=>old.dataset.localId?b.dataset.localId===old.dataset.localId:b.href===old.href)||now[Math.min(prior.indexOf(old),now.length-1)]
    next?.focus({preventScroll:true})
  }
}
function overview(){
  const chosen=area.value
  const name=areas[chosen]||'neighbourhood'
  $('current-day').innerHTML=icon('calendar',21)+' '+dateText(day)
  $('place').textContent=name
  $('place').closest('.mast').classList.toggle('long-name',name.length>13)
  $('area-text').innerHTML=icon('area',19)+(chosen?'Change area':'Choose an area')+icon('down',16)
  const nearby=rows.filter(e=>!chosen||e.area===chosen)
  const current=nearby.filter(e=>e.date===day)
  const picks=(current.length?current:nearby).slice(0,2)
  const todayHeading=bar('calendar','What’s on today','/whats-on/','All activities')
  const intro=current.length?'':picks.length?'<p>Nothing else listed today. Here’s what’s coming up next.</p>':empty('No upcoming activities listed here yet. Try another area.')
  const more=current.length>2?'<a class="more-link" href="/whats-on/#today">See all '+current.length+' activities today</a>':''
  fill('day-list',todayHeading+'<div class="stack">'+intro+picks.map(e=>eventCard(e,true)).join('')+more+'</div>',picks)
  const saturday=add(monday(day),5),sunday=add(saturday,1)
  const free=nearby.filter(e=>e.price===0 && weekday(e.date)>=6)
  const weekend=free.filter(e=>e.date===saturday||e.date===sunday).slice(0,2)
  const next=free.find(e=>e.date>sunday)
  const shown=weekend.length?weekend:next?[next]:[]
  const browse=chosen?'<a href="/whats-on/#free-weekend-all">Check all areas</a>':'<a href="/whats-on/">Browse activities</a>'
  const hint=weekend.length?'':empty('No free activities listed '+(chosen?'in '+esc(name)+' ':'')+'this weekend. '+browse)+(next?'<p><strong>Next free weekend activity</strong></p>':'')
  fill('weekend-list',bar('sun','Free this weekend','/whats-on/#free-weekend','See weekend')+'<div class="stack">'+hint+shown.map(e=>eventCard(e)).join('')+'</div>',shown)
  if($('support-list').childElementCount)return
  $('support-list').innerHTML=bar('search','Local support','/#support','Directory')+'<div class="plain-links">'+
    [['people','Somewhere to go for company','/meet','apricot'],['home','Help with everyday tasks','/practical','sky'],['heart','Local support and services','','lavender']]
    .map(([i,text,path,c])=>'<a class="help-line '+c+'" href="/#support'+path+'">'+icon(i,25)+text+'</a>').join('')+'</div>'
  $('local-guides').innerHTML=bar('book','Practical guides','/guides/','All guides')+'<a class="help-line paper" href="/#after-hospital">'+icon('home',29)+'Leaving hospital</a>'
}
function savedDates(){
  const saved=local.read('event')
  const active=rows.filter(e=>saved.has(e.key))
  const shown=savedView()?active:active.slice(0,2)
  const past=saved.size-active.length
  const hint=past?empty('Some saved dates have passed or are unavailable. <a href="/whats-on/#saved">Review them in My activities</a>.'):''
  const prompt=!saved.size?empty('Choose the bookmark on an activity to keep it here. <a href="/whats-on/">Explore activities</a>.'):''
  const heading=savedView()?bar('calendar','Activities','/whats-on/#saved','See my plan'):bar('bookmark','My saved activities','#saved','All saved')
  fill(savedView()?'saved-dates':'activity-list',heading+'<div class="stack">'+shown.map(e=>eventCard(e)).join('')+hint+prompt+'</div>',shown)
}
function noteTime(n){
  return noticeEvent(n)?.when||n.category+' · '+areaLabel(n.area)
}
function miniNote(n){
  const art=noticeArt(n)?.markup.replace(/(href|src)="/g,'$1="/community/')||''
  return `<a class="mini-note" href="/community/#notice/${n.id}"><span class="tack"></span>
    ${art?'<span class="mini-art" aria-hidden="true">'+art+'</span>':''}
    <strong>${esc(n.title)}</strong><span class="mini-day">${esc(noteTime(n))}</span></a>`
}
function renderBoard(){
  const mine=savedView(),saved=local.read('notice')
  const live=notices?unpack(notices):[]
  const items=mine?live.filter(n=>saved.has(n.id)):live.filter(n=>!area.value||n.area===area.value).slice(0,2)
  const heading=bar('pin',mine?'Corkboard':'New on the corkboard','/community/','View board')
  let content
  if(mine&&!saved.size)content=empty('No saved notices yet.')
  else if(boardError)content=empty('The corkboard couldn’t load. <button class="board-retry" type="button">Try again</button>')
  else if(!notices)content='<p role="status">Loading notices…</p>'
  else if(!items.length)content=empty(mine?'No current saved notices.':'There are no current notices for this area. <a href="/community/">Visit the corkboard</a>.')
  else if(!mine)content='<div class="mini-cork">'+items.map(miniNote).join('')+'</div>'
  else content='<div class="stack">'+items.map(n=>`<article class="entry"><div class="entry-copy">
    <p>${esc(areaLabel(n.area))}</p><h3><a href="/community/#notice/${n.id}">${esc(n.title)}</a></h3>
    <p>${esc(noteTime(n))}</p></div></article>`).join('')+'</div>'
  fill(mine?'saved-notices':'local-board',heading+content,items,'notice')
  document.querySelector('.board-retry')?.addEventListener('click',loadBoard)
  for(const n of live)nextRefresh=Math.min(nextRefresh,n.expiresAt,noticeEvent(n)?.until??Infinity)
  schedule()
}
async function loadBoard(){
  if(loading)return
  loading=true
  boardError=false
  try{
    const response=await api()
    notices=unpack(response.notices)
    local.reconcileNotices(notices,response.notices.length)
  }catch{
    notices=null
    boardError=true
  }finally{
    loading=false
    renderBoard()
  }
}
function serviceWarnings(s){
  if(s.unavailable)return ''
  return [serviceNotice(s),unresolvedSourceNotice(s)].filter(Boolean)
    .map(text=>'<p><strong>'+esc(text)+'</strong></p>').join('')
}
async function savedServices(){
  const ids=local.read('service')
  const title=bar('heart','Support services','/#support','Find support')
  if(!savedView())return
  if(!ids.size)return fill('saved-services',title+empty('No support services saved in this tab.'))
  if(!services&&!pendingServices&&!serviceError){
    pendingServices=true
    try{
      const response=await fetch('/assets/directory.json',{credentials:'omit',referrerPolicy:'no-referrer'})
      if(!response.ok)throw Error()
      const {resources}=await response.json()
      services=new Map(resources.map(s=>[s.id,s]))
    }catch{serviceError=true}
    pendingServices=false
    return savedServices()
  }
  if(!services)return fill('saved-services',title+empty(serviceError?'Services could not load. Please refresh the page.':'Loading services…'))
  const items=[...ids.keys()].map(id=>services.get(id)||{id,name:'Service no longer listed',unavailable:true})
  fill('saved-services',title+'<div class="stack">'+items.map(s=>`<article class="entry"><div class="entry-copy">
    <p>${esc(s.category)} ${s.directoryId?' · '+esc(s.national?'National':s.directoryId==='wider-support'?'Wider support':areaLabel(s.directoryId)):''}</p>
    <h3>${s.unavailable?s.name:'<a href="/#service/'+esc(s.id)+'">'+esc(s.name)+'</a>'}</h3>
    <p>${esc(s.description)}</p>${serviceWarnings(s)}</div></article>`).join('')+'</div>',items,'service')
}
function schedule(){
  clearTimeout(refreshTimer)
  refreshTimer=setTimeout(render,Math.max(100,nextRefresh-Date.now()+30))
}
function render(){
  const now=Date.now()
  day=today(now)
  rows=occurrences(records,now)
  nextRefresh=instant(add(day,1),'00:00')
  for(const row of rows)nextRefresh=Math.min(nextRefresh,row.at??Infinity,row.deadline?Date.parse(row.deadline):Infinity)
  const saved=savedView()
  document.title=(saved?'Saved':'My neighbourhood')+' | Community Navigator'
  $('overview').hidden=saved
  $('saved-page').hidden=!saved
  // Remove off-screen data, including notices that could expire in the other view.
  for(const id of saved?['local-board','day-list','weekend-list','activity-list']:['saved-dates','saved-notices','saved-services'])$(id).replaceChildren()
  if(saved)savedServices()
  else overview()
  savedDates()
  renderBoard()
  local.updated()
}
area.onchange=()=>{local.choose(area.value);render()}
window.addEventListener('hashchange',()=>{render();$('main').focus();scrollTo(0,0)})
window.addEventListener('navigator-saved',({detail})=>{
  if(detail.kind==='event')savedDates()
  if(detail.kind==='service')savedServices()
  if(detail.kind==='notice')renderBoard()
})
window.addEventListener('storage',()=>{savedDates();renderBoard()})
window.addEventListener('pageshow',event=>{if(event.persisted){area.value=local.area();render();loadBoard()}})
document.addEventListener('visibilitychange',()=>{if(!document.hidden){render();loadBoard()}})
render()
loadBoard()
