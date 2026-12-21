import {api,areas,areaLabel,categories,colours,DAY,matches,unpack,validId,website} from './core.js'
import {calendar,cups,icon,plant} from './art.js'
import {noticeArt} from './notice-art.js'
import {noticeEvent} from './event-links.js'

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const board=$('#board'), modal=$('#modal'), search=$('#query')
const text=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const btn=(cmd,label,sym='',cls='btn',id='')=>`<button type="button" class="${cls}" data-cmd="${cmd}" data-id="${id}">${sym?icon(sym):''}${text(label)}</button>`
const date=ts=>new Date(ts).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/London'})
const pins=['#fa5d50','#4ca0f2','#ffd239','#f26f87','#996cec','#ff6850','#50bc8c','#f15c50']
const pref=key=>{try{return sessionStorage.getItem(key)}catch{return null}}
function remember(key,value){try{sessionStorage.setItem(key,value)}catch{}}
const viewKey='navigator-board-view'
const areaKey='navigator-board-area'
const bookmarkKey='navigator-board-saved'
const readingKey='navigator-reading-options'
const energyKey='navigator-low-energy'
const reading={large:'large',plain:'no-pictures',quiet:'reduced-colours'}
const classes=document.documentElement.classList
let view=pref(viewKey)==='list'?'list':'board'
const localArea=()=>window.NavLocal?(window.NavLocal.area()||'all'):pref(areaKey)
const validArea=value=>value==='all'||Object.hasOwn(areas,value)
const areaFromHash=()=>location.hash.slice(1).replace(/^board\//,'')
const filter={area:[areaFromHash(),localArea(),'all'].find(validArea),category:'',saved:false,search:''}
let notices=[],ready=false,failed=false,loading=false,page=1,expiryTimer
let dialogId='',controller,priorFocus,toastTimer
const reported=new Set()
const get=id=>notices.find(n=>n.id===id&&n.expiresAt>Date.now())
const saved=new Map()
function readBookmarks(){
  try{
    const entries=JSON.parse(localStorage.getItem(bookmarkKey)||'[]')
    saved.clear()
    for(const [id,deadline] of entries){
      if(validId(id)&&Number.isFinite(deadline)&&deadline>Date.now()&&deadline<=Date.now()+28*DAY)saved.set(id,deadline)
    }
  }catch{}
}
function keepBookmarks(){
  for(const [id,deadline] of saved){
    if(deadline<=Date.now()||reported.has(id)||(ready&&!failed&&notices.length<400&&!get(id)))saved.delete(id)
  }
  try{
    if(saved.size)localStorage.setItem(bookmarkKey,JSON.stringify([...saved]))
    else localStorage.removeItem(bookmarkKey)
    window.NavLocal?.updated()
    return true
  }catch{return false}
}
const pressed=(button,on)=>button.setAttribute('aria-pressed',String(on))
function setReading(key,on){
  classes.toggle(key,on)
  pressed($('[data-setting="'+key+'"]'),on)
}
function readPrefs(){
  const opts=(pref(readingKey)||'').split(' ')
  for(const [key,name] of Object.entries(reading))setReading(key,opts.includes(name))
  setReading('energy',pref(energyKey)==='on')
  if(!classes.contains('energy'))view=pref(viewKey)==='list'?'list':'board'
}
function toast(value,undo=''){
  clearTimeout(toastTimer)
  const el=$('#toast')
  el.hidden=false
  el.textContent=value
  if(undo)el.insertAdjacentHTML('beforeend',btn('undo','Undo','','text-btn',undo))
  toastTimer=setTimeout(()=>{if(!el.matches(':focus-within,:hover'))el.hidden=true},undo?10000:3900)
}
$('#toast').addEventListener('focusout',()=>$('#toast').hidden=true)
$('#toast').addEventListener('pointerleave',()=>{
  if(!$('#toast').matches(':focus-within'))$('#toast').hidden=true
})
function setArea(area){
  if(!validArea(area))return
  filter.area=area
  if(window.NavLocal)window.NavLocal.choose(area==='all'?'':area)
  else remember(areaKey,area)
  if(location.hash!=='#board/'+area)history.replaceState(null,'','#board/'+area)
}
function resetFilters(){
  filter.saved=false
  filter.search=search.value=''
  filter.category=''
  page=1
}
function tag(n){
  return `<span class="tag">${icon(categories[n.category])}${text(n.category)}</span>`
}
const picturesVisible=()=>!classes.contains('plain')&&!classes.contains('energy')
function timing(event){
  return event?`<time class="when" datetime="${event.date}">${text(event.when)}</time>`:''
}
function eventLink(event,title){
  return event?`<a class="text-btn event-link" href="${event.href}" aria-label="View in What’s On, ${text(title)}">${icon('calendar')}View in What’s On</a>`:''
}
function tile(n,i){
  const event=noticeEvent(n)
  const stamp=view==='board'&&i%3===0&&n.publishedAt>Date.now()-7*DAY?'<span class="stamp">New this week</span>':''
  const until=new Date(n.expiresAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Europe/London'})
  const location=filter.area==='all'?areaLabel(n.area):n.place||areaLabel(n.area)
  const mark=(saved.has(n.id)?'Unsave ':'Save ')+n.title
  const showPictures=picturesVisible()
  const artwork=showPictures?noticeArt(n):null
  const inlineDrawing=view==='board'&&artwork&&!artwork.photo
  const drawing=inlineDrawing?artwork.markup:''
  const thumbnail=showPictures&&n.hasPicture?`<canvas class="photo preview" aria-hidden="true" data-notice="${n.id}"></canvas>`:inlineDrawing?'':artwork?.markup||''
  const shortBody=n.body.length>180?Array.from(n.body).slice(0,175).join('').trimEnd()+'…':n.body
  const file=n.hasPicture?`<span class="linkline">${icon('image')}View picture or leaflet</span>`:''
  const site=n.url&&!event?`<span class="linkline">${icon('link')}${text(new URL(n.url).hostname)}</span>`:''
  const meta=`<span class="meta"><span>${icon('map')}${text(location)}</span><time datetime="${new Date(n.expiresAt).toISOString()}" title="Until ${date(n.expiresAt)}">On board until ${until}</time></span>`
  const links=event?`<div class="notice-links">${eventLink(event,n.title)}</div>`:''
  return `<article class="tile${thumbnail&&view==='board'?' photo-tile':''}${i%4===1?' torn':''}${i%3===0?' circled':''}" style="--sheet:var(--${n.colour});--pin:${pins[i%8]}">
  ${view==='list'?'':i%5===1?'<span class="tape"></span>':'<span class="stud"></span>'}
  <button class="open" data-cmd="open" data-id="${n.id}">
  ${view==='list'?`<span class="thumb">${thumbnail||icon(n.hasPicture?'image':categories[n.category])}</span>`:thumbnail}
  <span class="summary"><span class="notice-top">${tag(n)}${stamp}</span>${artwork?.below?'':drawing}<span class="title">${text(n.title)}</span>${timing(event)}<span class="blurb">${text(shortBody)}</span>${artwork?.below?drawing:''}${file||site||'<span class="linkline">Read notice</span>'}</span>${view==='list'?meta:''}
  </button>${links}${view==='list'?'':meta}<button class="bookmark" aria-label="${text(mark)}" title="${text(mark)}" data-cmd="bookmark" aria-pressed="${saved.has(n.id)}" data-id="${n.id}">${icon('bookmark')}</button></article>`
}

// These are permanent signposts, separate from the count of published notices.
function welcome(){
  const place=filter.area==='all'?'this board':'the '+areaLabel(filter.area)+' board'
  return `<article class="tile guide script sticky" style="--sheet:var(--yellow);--pin:${pins[0]}"><span class="stud"></span>
    <div class="guide-body"><span class="tag">${icon('group')}Welcome</span>${cups}
    <h2 class="title">Be the first!</h2>
    <p>There are no notices on ${place} yet. Have a group, swap or event to share?</p>
    ${btn('new','Add a notice','plus','text-btn')}</div></article>
  <!-- Canal photograph by Ollie Singleton, unsplash.com/photos/CQadqd1i-wQ -->
  <article class="tile guide photo-tile"  style="--sheet:var(--white)"><span class="tape"></span>
    <div class="guide-body"><img class="photo" src="canal.webp" alt="" width="540" height="346">
    <span class="tag">${icon('calendar')}Navigator calendar</span><h2 class="title">What’s on nearby?</h2>
    <p>Browse walks, workshops and other local activities by date.</p>
    <a href="/whats-on/" class="text-btn">See what’s on</a></div></article>
  <article class="tile guide" style="--sheet:var(--lilac);--pin:${pins[2]}"><span class="stud"></span>
    <div class="guide-body"><span class="tag">${icon('papers')}How it works</span>
    <h2 class="title">Monday mornings</h2>${calendar}
    <p>We check every submission before it goes up. Notices stay on the board for 28 days.</p>
    ${btn('rules','What can I share?','','text-btn')}</div></article>
  <article class="tile guide" style="--sheet:var(--mint);--pin:${pins[3]}"><span class="stud"></span>
    <div class="guide-body"><span class="tag">${icon('heart')}Navigator directory</span><h2 class="title">Looking for support?</h2>
    <p>Search for groups and services near you, from practical help to places to meet people.</p>${plant}
    <a href="/#support" class="text-btn">Find support</a></div></article>`
}
function empty(){
  if(failed)return `<div class="empty"><h2>We couldn’t load the notices</h2><p>Try again or <a href="/whats-on/">browse the calendar</a> while the board is unavailable.</p>${btn('refresh','Try again')}</div>`
  if(!ready)return '<div class="empty"><p>Loading notices…</p></div>'
  return `<div class="empty"><h2>${filter.saved?'No saved notices here':'No matching notices'}</h2>
  <p>${filter.saved?'Bookmark a notice to keep it on this device until it expires.':'Try a different search or check another area.'}</p>
  ${btn('clear','Show all notices')}</div>`
}
// Only render approved thumbnails in the viewport. Cancel off-screen transfers
// and limit concurrent requests on slower connections.
const pending=new Set(), transfers=new Map(), thumbnails=new Map()
const observer=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(isIntersecting&&target.isConnected)pending.add(target)
    else {
      pending.delete(target)
      transfers.get(target)?.abort()
    }
  }
  nextThumbnail()
})
function nextThumbnail(){
  for(const canvas of pending){
    if(transfers.size>=3)return
    if(transfers.has(canvas))continue
    pending.delete(canvas)
    const {notice:id}=canvas.dataset
    if(!canvas.isConnected||!get(id))continue
    const transfer=new AbortController()
    transfers.set(canvas,transfer)
    renderThumbnail(canvas,id,transfer.signal)
  }
}
async function renderThumbnail(canvas,id,signal){
  try{
    const [{drawPicture},picture]=await Promise.all([
      import('./pictures.js'),thumbnails.get(id)||api('/thumbnail/'+id,null,signal)
    ])
    if(signal.aborted||!canvas.isConnected||!get(id))return
    drawPicture(canvas,picture)
    if(thumbnails.size===12)thumbnails.delete(thumbnails.keys().next().value)
    thumbnails.set(id,picture)
  }catch{
    if(signal.aborted)return
    canvas.closest('.tile')?.classList.remove('photo-tile')
    canvas.replaceWith(document.createRange().createContextualFragment(view==='list'?icon('image'):''))
  }finally{
    if(!signal.aborted)observer.unobserve(canvas)
    transfers.delete(canvas)
    nextThumbnail()
  }
}
const resize=new ResizeObserver(()=>sizeCards())
function sizeCards(){
  if(view==='list'||board.classList.contains('empty-board'))return
  const cards=[...board.children].filter(el=>el.classList.contains('tile'))
  const style=getComputedStyle(board),gap=parseFloat(style.columnGap)||20
  const n=Number(style.getPropertyValue('--n'))
  const heights=cards.map(el=>el.offsetHeight+parseFloat(getComputedStyle(el).marginTop))
  cards.forEach((el,i)=>{
    const rows=Math.ceil((heights[i]+(i>=cards.length-n?4:gap+14))/4)
    if(el.style.gridRowEnd!=='span '+rows)el.style.gridRowEnd='span '+rows
  })
}
function render(){
  resize.disconnect()
  observer.disconnect()
  pending.clear()
  transfers.forEach(transfer=>transfer.abort())
  const area=areaLabel(filter.area), list=matches(notices,filter,saved)
  const low=classes.contains('energy')
  if(low)view='list'
  $('.views').hidden=low
  page=Math.min(page,Math.max(1,Math.ceil(list.length/(low?3:24))))
  const start=low?(page-1)*3:0,visible=page*(low?3:24)
  $('#areaName').textContent=area
  $('#choose').setAttribute('aria-label','Change borough or area, '+area)
  $('#catName').textContent=filter.category||'All categories'
  $('#choose').dataset.selected=String(filter.area!=='all')
  $('#category').dataset.selected=String(!!filter.category)
  pressed($('#saved'),filter.saved)
  $$('[data-view]').forEach(b=>pressed(b,b.dataset.view===view))
  $('#status').textContent=failed?'Notices unavailable':ready?`${list.length} ${filter.saved?'saved ':''}notice${list.length===1?'':'s'} · ${area}`:'Loading notices'
  $('#applied').innerHTML=['category','saved','search'].filter(k=>filter[k]).map(k=>{
    const label=text(k==='saved'?'Saved':filter[k])
    return `<button class="board-chip" data-cmd="remove-filter" data-filter="${k}" aria-label="Remove filter ${label}">${label}${icon('x')}</button>`
  }).join('')
  board.setAttribute('aria-label',area+' notices')
  board.setAttribute('aria-busy',String(loading))
  const guides=ready&&!failed&&!list.length&&!filter.saved&&!filter.category&&!filter.search.trim()
  board.className=(view==='list'?'list ':'')+(guides?'guides-only':list.length?'':'empty-board')
  board.innerHTML=guides?welcome():list.length?list.slice(start,visible).map(tile).join(''):empty()
  if(view==='board'&&list.length===2&&filter.area!=='all'&&!filter.category&&!filter.search&&!filter.saved){
    board.classList.add('short')
    board.insertAdjacentHTML('beforeend',`<aside class="tile guide sticky" style="--sheet:var(--yellow)"><span class="tape"></span>
      <div class="guide-body">${cups}<h2 class="title">Something to share?</h2><p>Tell people in ${text(area)} about a local event, group or free item.</p>
      ${btn('new','Submit a notice','plus','btn primary')}${btn('rules','What can I share?','','text-btn')}</div></aside>`)
  }
  for(const canvas of board.querySelectorAll('canvas.preview'))observer.observe(canvas)
  $('#pager').hidden=!low||list.length<=3
  $('#range').textContent=low&&list.length>3?(start+1)+'–'+Math.min(visible,list.length)+' of '+list.length:''
  $('[data-cmd="prev"]').disabled=page===1
  $('[data-cmd="next"]').disabled=visible>=list.length
  $('#more').hidden=low||list.length<=visible
  $('#more').dataset.start=String(visible)
  if(view!=='list'){
    sizeCards()
    for(const card of board.querySelectorAll('.tile'))resize.observe(card)
  }
}
function choice(type,value,name,count){
  return `<button data-${type}="${text(value)}" aria-pressed="${filter[type]===value}">${text(name)}${filter[type]===value?icon('check'):count!=null?`<small>${count}</small>`:''}</button>`
}
function pickMenus(){
  $('#areas').innerHTML=['all',...Object.keys(areas)].map(a=>choice('area',a,areaLabel(a),ready&&!failed?notices.filter(n=>a==='all'||n.area===a).length:null)).join('')
  $('#categories').innerHTML=['',...Object.keys(categories)].map(c=>choice('category',c,c||'All categories')).join('')
}
function closePickers(){
  $$('.picker .pop').forEach(el=>{el.hidden=true;el.previousElementSibling.setAttribute('aria-expanded','false')})
}
function refreshBoard(){
  const focused=board.contains(document.activeElement)?document.activeElement.dataset:null
  notices=notices.filter(n=>n.expiresAt>Date.now()&&!reported.has(n.id))
  keepBookmarks()
  for(const id of thumbnails.keys())if(!get(id))thumbnails.delete(id)
  if(dialogId&&!get(dialogId)){modal.close();toast('This notice is no longer available.')}
  else if(dialogId&&$('#session')){
    const n=get(dialogId),event=noticeEvent(n)
    if(($('#session a')?.getAttribute('href')||'')!==(event?.href||'')){
      $('#session').innerHTML=timing(event)+eventLink(event,n.title)
    }
    const save=modal.querySelector('[data-cmd=bookmark]')
    if(save)save.innerHTML=icon('bookmark')+(saved.has(n.id)?'Remove from saved':'Save notice')
  }
  render()
  if(focused?.id&&validId(focused.id)){
    const action=focused.cmd==='bookmark'?'bookmark':'open'
    ;(board.querySelector('[data-id="'+focused.id+'"][data-cmd="'+action+'"]')||board).focus({preventScroll:true})
  }
  clearTimeout(expiryTimer)
  const now=Date.now()
  const delay=notices.reduce((min,n)=>Math.min(min,Math.min(n.expiresAt,noticeEvent(n,now)?.until??Infinity)-now+50),3600000)
  expiryTimer=setTimeout(refreshBoard,Math.max(100,delay))
}
let lastRequest=0
async function load(){
  if(loading)return
  loading=true
  lastRequest=Date.now()
  board.setAttribute('aria-busy','true')
  try{
    const response=await api()
    notices=unpack(response.notices)
    ready=true
    failed=false
  }catch{
    notices=[]
    failed=true
  }finally{
    loading=false
    refreshBoard()
  }
}
function show(title,body,colour='lilac',id=''){
  if(!modal.open)priorFocus=document.activeElement
  controller?.abort()
  controller=new AbortController()
  dialogId=id
  modal.innerHTML=`<div class="modal-head" style="--sheet:var(--${colour})"><h2 id="dialogTitle" tabindex="-1">${text(title)}</h2><button type="button" aria-label="Close" data-cmd="close">${icon('x')}</button></div><div class="content stack">${body}</div>`
  if(!modal.open)modal.showModal()
  $('#dialogTitle').focus({preventScroll:true})
  modal.scrollTop=0
}
modal.addEventListener('close',()=>{
  if(modal.open)return
  controller?.abort()
  modal.replaceChildren()
  if(dialogId&&location.hash==='#notice/'+dialogId)history.replaceState(null,'',location.pathname)
  dialogId=''
  if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true})
  else if(priorFocus?.dataset.id){
    const match=board.querySelector('[data-id="'+priorFocus.dataset.id+'"]')
    ;(match||board).focus({preventScroll:true})
  }
})
modal.addEventListener('click',e=>{
  if(e.target!==modal||$('form'))return
  const r=modal.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
})

function openLinkedNotice(){
  const id=location.hash.slice('#notice/'.length)
  if(!location.hash.startsWith('#notice/')||!validId(id)||!ready||failed)return
  const n=get(id)
  if(!n)return toast('This notice is no longer available.')
  details(n)
}
async function copyNotice(n){
  const feedback=$('#copy-result')
  const url=new URL('/community/#notice/'+n.id,location.origin).href
  try{
    await navigator.clipboard.writeText(url)
    feedback.textContent='Notice link copied.'
  }catch{
    if(!feedback.isConnected)return
    feedback.innerHTML=`<label class="field">Select and copy this notice link<input type="text" readonly value="${text(url)}"></label>`
    feedback.querySelector('input').select()
  }
}
function details(n){
  const event=noticeEvent(n)
  const time=new Date(n.expiresAt).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'})
  const link=n.url?`<a class="filelink" href="${text(n.url)}" target="_blank" rel="noopener noreferrer nofollow ugc">${icon('link')}Visit ${text(new URL(n.url).hostname)} (new tab)</a>`:''
  const location=[n.place,n.place===areaLabel(n.area)?'':areaLabel(n.area)].filter(Boolean).join(', ')
  show(n.title,`<div class="row">${tag(n)}<span class="inline meta-detail">${icon('map')}${text(location)}</span></div>
  <div class="row" id="session">${timing(event)}${eventLink(event,n.title)}</div>
  ${picturesVisible()?noticeArt(n,true)?.markup||'':''}
  <p class="detail-text">${text(n.body)}</p>
  ${n.hasPicture?`<div id="material" class="stack"><p>${text(n.alt)}</p>${btn('picture','View picture or leaflet','image','btn',n.id)}</div>`:''}
  ${link}
  <p class="sub">${n.author?text(n.author)+' · ':''}Posted ${date(n.publishedAt)}<br>Comes down on ${date(n.expiresAt)} at ${time} UK time.</p>
  <p class="sub">Check the details with the organiser before travelling or paying for anything.</p>
  <div class="row">${btn('bookmark',saved.has(n.id)?'Remove from saved':'Save notice','bookmark','btn',n.id)}
  ${btn('copy','Copy link','link','btn',n.id)}
  ${btn('report','Report notice','flag','text-btn',n.id)}</div>
  <div id="copy-result" role="status" class="sub"></div>`,n.colour,n.id)
  if(n.hasPicture&&picturesVisible())loadPicture(n)
}
async function loadPicture(n){
  const section=$('#material'),signal=controller.signal
  if(!section)return
  section.innerHTML='<p role="status">Loading picture…</p>'
  try{
    const [{drawPicture},picture]=await Promise.all([import('./pictures.js'),api('/picture/'+n.id,null,signal)])
    if(!section.isConnected||signal.aborted)return
    const canvas=drawPicture(document.createElement('canvas'),picture)
    canvas.setAttribute('role','img')
    canvas.setAttribute('aria-label',n.alt||'Picture accompanying this notice')
    canvas.className='attachment'
    section.replaceChildren(canvas)
    canvas.toBlob(blob=>{
      if(!blob||!section.isConnected||signal.aborted)return
      const link=document.createElement('a')
      link.className='filelink'
      link.href=URL.createObjectURL(blob)
      signal.addEventListener('abort',()=>URL.revokeObjectURL(link.href),{once:true})
      link.download='community-notice.png'
      link.textContent='Download picture (PNG)'
      section.append(link)
    },'image/png')
  }catch{
    if(!signal.aborted)section.innerHTML=`<p role="status">We couldn’t load this picture. ${text(n.alt)}</p>${btn('picture','Try again','image','btn',n.id)}`
  }
}
function bookmark(n,trigger){
  const remove=saved.has(n.id)
  if(remove)saved.delete(n.id)
  else saved.set(n.id,n.expiresAt)
  const kept=keepBookmarks()
  const message=remove?'Removed from saved.':kept?'Saved on this device until '+date(n.expiresAt)+'.':'Saved for this visit only. Browser storage is unavailable.'
  if(modal.open){
    trigger.innerHTML=icon('bookmark')+(remove?'Save notice':'Remove from saved')
    const result=$('#bookmark-result')||document.createElement('p')
    result.id='bookmark-result'
    result.className='sub'
    result.setAttribute('role','status')
    result.textContent=message
    if(remove)result.insertAdjacentHTML('beforeend',btn('undo','Undo','','text-btn',n.id))
    trigger.parentElement.after(result)
    render()
  }else{
    render()
    toast(message,remove?n.id:'')
    ;(board.querySelector('[data-cmd="bookmark"][data-id="'+n.id+'"]')||$('#saved')).focus({preventScroll:true})
  }
}
const trap='<label hidden>Leave blank<input type="text" name="company" tabindex="-1" autocomplete="off"></label>'
const urgency='<p class="sub">This board isn’t monitored for urgent requests. <a href="/#urgent" target="_blank" rel="noopener">Crisis help (new tab)</a></p>'
const failure='<p role="alert" class="hint warning" id="formError" hidden></p>'
function problem(error,form){
  const label=form.querySelector('#formError')
  label.textContent=error instanceof TypeError||error.name==='AbortError'?'We couldn’t confirm receipt. Check your connection before trying again.':error.message
  label.hidden=false
  label.scrollIntoView({block:'nearest'})
}
function busy(form,on){
  form.querySelectorAll('input,textarea,select,button').forEach(el=>el.disabled=on)
  form.setAttribute('aria-busy',String(on))
  $('#modal .modal-head button').disabled=on
}
modal.addEventListener('cancel',event=>{
  if(modal.querySelector('form[aria-busy=true]'))event.preventDefault()
})
function report(n){
  show('Report notice',`<p><strong>${text(n.title)}</strong></p>
  <p>Reporting hides this notice until we’ve checked it. Please only report a genuine concern.</p>
  <form class="stack" id="report" autocomplete="off">
  ${trap}
  <label class="field"><span>What concerns you?</span><select name="reason" required>
  <option value="">Choose a reason</option><option value="privacy">Private information</option><option value="spam">Scam or advertising</option><option value="harm">Harmful or abusive content</option><option value="outdated">Incorrect or out of date</option><option value="other">Something else</option></select></label>
  ${urgency}${failure}
  <div class="row">${btn('open','Cancel','','btn',n.id)}<button type="submit" class="btn danger">${icon('flag')}Report notice</button></div></form>`,'peach',n.id)
  const form=$('#report')
  const send=form.querySelector('[type=submit]')
  form.onsubmit=async e=>{
    e.preventDefault()
    const fd=new FormData(form)
    busy(form,true)
    send.textContent='Reporting…'
    try{
      const response=await api('/report',{id:n.id,reason:fd.get('reason'),company:fd.get('company')})
      if(response?.ok!==true)throw Error('We couldn’t confirm your report. Please try again later.')
      reported.add(n.id)
      show('Notice reported',`<p>Thank you for letting us know. The notice is hidden while we review it.</p>${btn('close','Back to the board','','btn primary')}`,'mint')
      $('#dialogTitle').classList.add('nv-confirmed')
      refreshBoard()
    }catch(err){
      if(!form.isConnected)return
      busy(form,false)
      send.innerHTML=icon('flag')+'Report notice'
      problem(err,form)
    }
  }
}
function compose(){
  const options=(items,selected)=>Object.keys(items).map(v=>`<option value="${text(v)}" ${selected===v?'selected':''}>${text(items[v])}</option>`).join('')
  const categoriesByName=Object.fromEntries(Object.keys(categories).map(v=>[v,v]))
  show('Submit a notice',`<p class="hint">We review submissions on Monday mornings. If selected, your notice will be public for 28 days. Use public details only.</p>
  <form id="compose" class="stack" autocomplete="off">
  ${trap}
  <ol id="progress" aria-label="Your notice">
    ${['Notice','Design','Check'].map((stage,i)=>`<li><span><b>${i+1}</b>${icon('check')}</span>${stage}</li>`).join('')}
  </ol>
  <div class="fields">
  <label class="field"><span>Borough or area</span><select name="area" required><option value="">Choose an area</option>${options(areas,filter.area)}</select></label>
  <label class="field"><span>Category</span><select name="category" required><option value="">Choose a category</option>${options(categoriesByName,filter.category)}</select></label></div>
  <label class="field"><span>Notice title</span><input type="text" name="title" placeholder="e.g. Saturday book swap" maxlength="70" required></label>
  <label class="field"><span>What’s happening?</span><textarea name="body" rows="4" required maxlength="700" placeholder="Add the date, time, public venue, cost, access and how to take part. Include the key details from any leaflet."></textarea><small id="counter">0 / 700 characters</small></label>
  <div class="fields">
  <label class="field"><span>Neighbourhood <small>(optional)</small></span><input type="text" name="place" maxlength="48" placeholder="e.g. Hayes"></label>
  <label class="field"><span>Group name <small>(optional)</small></span><input type="text" name="author" maxlength="60" placeholder="e.g. Community Book Club"></label></div>
  <label class="field"><span>Website <small>(optional)</small></span><input type="url" name="url" placeholder="https://" inputmode="url" maxlength="400"><small>Use a public website without tracking or sign-in details.</small></label>
  <div class="field"><label for="file"><strong>Picture or leaflet</strong> <small>(optional)</small></label>
  <input type="file" id="file" name="file" accept=".png,.jpeg,.jpg,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf">
  <small>One JPG, PNG, WebP or single-page PDF up to 5 MB. We send only a flat picture. Check the preview, including any QR codes. Links in a leaflet won’t work.</small>
  <div class="row" id="fileLine" hidden><small id="fileLabel" role="status"></small>${btn('clearfile','Remove file','trash','text-btn')}</div>
  <canvas class="attachment" id="preview" aria-label="Picture preview" role="img" hidden></canvas>
  <p id="fileError" class="hint warning" role="alert" hidden></p></div>
  <label id="altField" class="field" hidden><span>Picture description</span><input type="text" name="alt" maxlength="180" placeholder="Describe the picture for someone who can’t see it."></label>
  <fieldset><legend>Paper colour</legend><div class="swatches">${Object.entries(colours).map(([key,name],i)=>`<label title="${name}" style="--sheet:var(--${key})"><input type="radio" aria-label="${name}" name="colour" value="${key}" ${i===0?'checked':''}>${icon('check')}</label>`).join('')}</div></fieldset>
  <div id="proof" hidden><h3>Check your notice</h3><div class="proof-paper"></div></div>
  <p>Leave out personal names, private addresses, phone numbers, emails, health information and photos of people.</p>
  <p class="sub">After an automated text check, Oscar reviews submissions privately with help from AI. He may edit for clarity and layout. <a href="/community/privacy/" target="_blank" rel="noopener">How we use submissions (new tab)</a></p>
  <label class="terms"><input required type="checkbox" name="consent"><span>I have permission to share this publicly, including any picture or leaflet. I’ve left out personal details and agree to the review described above.</span></label>
  ${urgency}${failure}
  <div class="row">${btn('close','Cancel','','text-btn')}<button type="submit" id="submit" class="btn primary">Submit for review</button></div>
  </form>`,'yellow')
  const form=$('#compose'), inp=$('#file'), alt=form.elements.namedItem('alt'), preview=$('#preview'), submit=$('#submit')
  let picture=null,version=0
  function updatePreview(){
    const field=key=>form.elements.namedItem(key)
    const value=key=>field(key).value.trim()
    const title=value('title'),body=value('body')
    $('#counter').textContent=field('body').value.length+' / 700 characters'
    let validURL=true
    try{website(value('url'))}catch{validURL=false}
    const notice=!!(title&&body&&value('area')&&value('category')&&validURL)
    const design=notice&&(!inp.files.length||!!(picture&&value('alt')))
    const done=[notice,design,design&&field('consent').checked]
    $$('#progress li').forEach((item,i)=>{
      item.classList.toggle('done',done[i])
      item.setAttribute('aria-label',item.textContent.trim()+(done[i]?', complete':''))
      if(i===done.indexOf(false))item.setAttribute('aria-current','step')
      else item.removeAttribute('aria-current')
    })
    $('#proof').hidden=!title&&!body
    const paper=$('.proof-paper')
    paper.style.setProperty('--sheet','var(--'+value('colour')+')')
    const place=[value('place'),areas[value('area')],value('author')].filter(Boolean).join(' · ')
    paper.innerHTML=`${value('category')?tag({category:value('category')}):''}<strong class="title">${text(title)}</strong>
      <p class="detail-text">${text(body)}</p><p class="linkline">${text(value('url'))}</p>
      <p class="sub">${text(place)}</p>`
  }
  form.addEventListener('input',updatePreview)
  updatePreview()
  function clear(){
    picture=null
    $('#fileLine').hidden=preview.hidden=$('#altField').hidden=$('#fileError').hidden=true
    alt.required=false
    alt.value=''
    preview.width=preview.height=0
    submit.disabled=false
    updatePreview()
  }
  $('[data-cmd=clearfile]').onclick=()=>{version++;inp.value='';clear();inp.focus()}
  inp.onchange=async()=>{
    const file=inp.files[0],v=++version
    clear()
    if(!file)return
    submit.disabled=true
    $('#fileLine').hidden=false
    $('#fileLabel').textContent='Preparing your picture…'
    try{
      const {preparePicture,drawPicture}=await import('./pictures.js')
      const converted=await preparePicture(file)
      if(v!==version||!form.isConnected)return
      drawPicture(preview,converted)
      picture=converted
      preview.hidden=$('#altField').hidden=false
      $('#fileLabel').textContent='Preview ready'
      alt.required=true
      submit.disabled=false
      updatePreview()
    }catch(err){
      if(v!==version||!form.isConnected)return
      $('#fileLabel').textContent='File unavailable'
      $('#fileError').textContent=err instanceof TypeError?'Unable to prepare the picture. Remove the file or try again.':err.message
      $('#fileError').hidden=false
    }
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    if(submit.disabled||inp.files.length&&!picture)return
    const fd=new FormData(form),value=key=>String(fd.get(key)||'').trim()
    try{
      if(!value('body')||!value('title'))throw Error('Please add a title and message.')
      if(picture&&!value('alt'))throw Error('Please add a short description of the picture.')
      if(!fd.has('consent'))throw Error('Please confirm you have permission to share this.')
      const fields={area:value('area'),category:value('category'),title:value('title'),body:value('body'),place:value('place'),author:value('author'),url:website(value('url')),colour:value('colour'),alt:picture?value('alt'):'',company:value('company'),consent:true,picture}
      busy(form,true)
      $('#formError').hidden=true
      submit.textContent='Submitting…'
      const response=await api('/submit',fields)
      if(typeof response?.receipt!=='string'||!response.receipt.trim())throw Error('We couldn’t confirm receipt. Please check with Navigator before sending it again.')
      submit.textContent='Submitted for review'
      submit.classList.add('nv-confirmed')
      show('Notice received',`<p>Thank you for sharing a notice for ${areaLabel(fields.area)}. We review submissions on Monday mornings. Sending a notice doesn’t guarantee publication.</p>
      <p class="hint"><strong>Your reference</strong><br><span id="receipt">${text(response.receipt)}</span></p>
      <p>Keep this reference in case you need to <a href="/#contact">request a correction or removal</a>. We won’t email you.</p>
      <div class="row">${btn('close','Back to the board','','btn primary')}</div>`,'mint')
      $('#modal .content').prepend(submit)
      picture=null
    }catch(err){
      busy(form,false)
      submit.textContent='Submit for review'
      problem(err,form)
    }
  }
}
function guidelines(){
  show('Board guidelines',`<p>Use this board to share local groups, events, volunteering, free items and neighbourhood information.</p>
  <ul>
    <li>Include a date, public venue, cost, accessibility details and how people can take part. Put important information from any leaflet in the notice itself.</li>
    <li>Only share material you have permission to use. Leave out personal contact details, private addresses, health information and photos of people.</li>
    <li>Keep it kind. No sales, fundraising requests, abuse or unsafe advice.</li>
    <li>If something worries you, open the notice and choose <strong>Report notice</strong>. We hide reported notices while we check them.</li>
  </ul>
  <p>Oscar checks submissions on Monday mornings with help from AI. Published notices and pictures come down after 28 days. <a href="/community/privacy/">Corkboard privacy</a></p>
  <p class="sub">Saved notices use bookmarks on this device. Clear a bookmark by selecting it again.</p>
  ${urgency}
  <div class="row">${btn('close','Close guidelines','','text-btn')}${btn('new','Submit a notice','plus','btn primary')}</div>`,'mint')
}


function command(el){
  const {cmd,id}=el.dataset
  const notice=id?get(id):null
  if(id&&!notice){
    modal.close()
    refreshBoard()
    return toast('This notice is no longer available.')
  }
  switch(cmd){
    case 'new':return compose()
    case 'close':return modal.close()
    case 'home':case 'clear':
      if(cmd==='clear')setArea('all')
      resetFilters()
      render()
      window.scrollTo(0,0)
      if(cmd==='clear')search.focus({preventScroll:true})
      return
    case 'saved':filter.saved=!filter.saved;page=1;render();return
    case 'rules':return guidelines()
    case 'open':return details(notice)
    case 'bookmark':return bookmark(notice,el)
    case 'copy':return copyNotice(notice)
    case 'undo':{
      const trigger=modal.querySelector('[data-cmd=bookmark]')
      if(trigger)trigger.focus({preventScroll:true})
      if(!saved.has(id))bookmark(notice,trigger)
      return
    }
    case 'remove-filter':{
      const key=el.dataset.filter
      if(key==='search')filter.search=search.value=''
      if(key==='saved')filter.saved=false
      if(key==='category')filter.category=''
      page=1
      render()
      $(key==='search'?'#query':'#'+key).focus({preventScroll:true})
      return
    }
    case 'prev':case 'next':
      page+=cmd==='prev'?-1:1
      render()
      board.querySelector('.open')?.focus()
      return
    case 'report':return report(notice)
    case 'picture':return loadPicture(notice)
    case 'refresh':el.disabled=true;el.textContent='Loading…';return load().then(openLinkedNotice)
    case 'more':{
      const next=Number(el.dataset.start)
      page++
      render()
      board.children[next]?.querySelector('button')?.focus()
      return
    }
  }
}
function hideNav(){$('#nav').classList.remove('shown');$('#toggle').setAttribute('aria-expanded','false')}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    const open=$('.choose[aria-expanded=true]')
    if(open){closePickers();open.focus()}
    if($('#reading').open){$('#reading').open=false;$('#reading summary').focus()}
    if($('#nav').classList.contains('shown')){hideNav();$('#toggle').focus()}
  }
  if(e.key==='ArrowDown'&&e.target.matches('.choose')){
    e.preventDefault()
    if(e.target.nextElementSibling.hidden)e.target.click()
    e.target.nextElementSibling.querySelector('button').focus()
  }else if(['ArrowDown','ArrowUp'].includes(e.key)&&e.target.closest('.picker-list')){
    e.preventDefault()
    const dir=e.key==='ArrowDown'?'nextElementSibling':'previousElementSibling'
    e.target[dir]?.focus()
  }
})
document.addEventListener('focusin',e=>{
  if(!e.target.closest('.picker'))closePickers()
  if(!e.target.closest('#reading'))$('#reading').open=false
})
document.addEventListener('click',e=>{
  const el=e.target.closest('button,a')
  if(!e.target.closest('#reading'))$('#reading').open=false
  if(!e.target.closest('#toggle'))hideNav()
  if(!e.target.closest('.picker'))closePickers()
  if(!el)return
  if(el.matches('a.event-link')){
    const id=dialogId||el.closest('.tile')?.querySelector('.open')?.dataset.id
    // Keep the place within this history entry, never the search text or a draft.
    history.replaceState({...history.state,boardSpot:{id,area:filter.area,category:filter.category,saved:filter.saved}},'')
    return
  }
  if(el.matches('.choose')){
    const menu=el.nextElementSibling,opening=menu.hidden
    closePickers()
    if(opening){pickMenus();menu.hidden=false;el.setAttribute('aria-expanded','true')}
    return
  }
  if(el.id==='toggle'){
    $('#toggle').setAttribute('aria-expanded',$('#nav').classList.toggle('shown'))
    return
  }
  if(el.dataset.setting){
    const key=el.dataset.setting,on=el.getAttribute('aria-pressed')!=='true'
    setReading(key,on)
    if(key==='energy'){
      remember(energyKey,on?'on':'off')
      view=on||pref(viewKey)==='list'?'list':'board'
    }
    else remember(readingKey,Object.entries(reading).filter(([key])=>classes.contains(key)).map(([,name])=>name).join(' '))
    page=1
    render()
    return
  }
  if('area' in el.dataset||'category' in el.dataset){
    if('area' in el.dataset){setArea(el.dataset.area);resetFilters()}
    else filter.category=el.dataset.category
    const trigger=el.parentElement.previousElementSibling
    page=1
    closePickers()
    render()
    trigger.focus()
    return
  }
  if(el.dataset.view){view=el.dataset.view;remember(viewKey,view);render();return}
  if(el.dataset.cmd){
    e.preventDefault()
    command(el)
  }
})
function viewport(){
  search.placeholder=window.innerWidth<=520?'Search…':'Search notices…'
  sizeCards()
}
function restoreSpot(){
  const spot=history.state?.boardSpot
  if(!spot||!validId(spot.id)||filter.area!==spot.area||!get(spot.id))return
  if(Object.hasOwn(categories,spot.category))filter.category=spot.category
  filter.saved=spot.saved&&saved.has(spot.id)
  const index=matches(notices,filter,saved).findIndex(n=>n.id===spot.id)
  if(index<0)return
  page=1+Math.floor(index/(classes.contains('energy')?3:24))
  render()
  document.fonts.ready.then(()=>{
    if(modal.open)return
    const card=board.querySelector('[data-id="'+spot.id+'"]')?.closest('.tile')
    const link=card?.querySelector('.event-link')||card?.querySelector('.open')
    link?.focus({preventScroll:true})
    card?.scrollIntoView({block:'center'})
  })
}
function revisit(){
  if(document.hidden)return
  readPrefs()
  readBookmarks()
  refreshBoard()
  if(Date.now()-lastRequest>60000)load()
}
$$('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon))
search.oninput=()=>{filter.search=search.value;page=1;render()}
window.addEventListener('resize',viewport)
window.addEventListener('pageshow',e=>{if(e.persisted)revisit()})
window.addEventListener('storage',e=>{
  if(e.key===bookmarkKey||e.key===null){readBookmarks();refreshBoard()}
})
document.addEventListener('visibilitychange',revisit)
window.addEventListener('hashchange',()=>{
  if(validArea(areaFromHash())){
    if(dialogId){dialogId='';modal.close()}
    setArea(areaFromHash())
    resetFilters()
    render()
  }
  else openLinkedNotice()
})
if(validArea(areaFromHash()))setArea(areaFromHash())
readPrefs()
readBookmarks()
keepBookmarks()
render()
viewport()
document.fonts.ready.then(sizeCards)
load().then(()=>{
  if(location.hash.startsWith('#notice/'))openLinkedNotice()
  else if(performance.getEntriesByType('navigation')[0]?.type==='back_forward')restoreSpot()
})
