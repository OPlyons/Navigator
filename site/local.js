import {areas,validId,DAY} from '../public/community/core.js'
import {illustration} from '../public/community/notice-art.js'

const areaKey='navigator-area'
const keys={service:'navigator-services',event:'navigator.activities.v1',notice:'navigator-board-saved'}
function area(){
  try{
    const value=sessionStorage.getItem(areaKey)||sessionStorage.getItem('navigator-board-area')
    if(Object.hasOwn(areas,value))return value
  }catch{}
  return ''
}
function choose(value){
  if(value && value!=='all' && !Object.hasOwn(areas,value))return
  try{
    sessionStorage.removeItem('navigator-board-area')
    if(!value||value==='all')sessionStorage.removeItem(areaKey)
    else sessionStorage.setItem(areaKey,value)
  }catch{}
}
const store=kind=>kind==='service'?sessionStorage:localStorage
function read(kind){
  try{
    const data=JSON.parse(store(kind).getItem(keys[kind])||'[]')
    if(!Array.isArray(data))return new Map()
    if(kind==='notice')return new Map(data.filter(pair=>Array.isArray(pair)&&validId(pair[0])&&Number.isSafeInteger(pair[1])&&pair[1]>Date.now()&&pair[1]<=Date.now()+28*DAY))
    const pattern=kind==='event'?/^[a-z0-9-]+@\d{4}-\d\d-\d\d$/:/^[a-z0-9-]+$/
    return new Map(data.filter(k=>typeof k==='string'&&pattern.test(k)).map(k=>[k,true]))
  }catch{return new Map()}
}
// A capped or failed feed cannot tell us which notices have been withdrawn.
function reconcileNotices(notices,total){
  if(total>=400)return
  const live=new Set(notices.map(n=>n.id))
  try{
    const data=JSON.parse(localStorage.getItem(keys.notice)||'[]')
    if(!Array.isArray(data)||!data.length)return
    const remaining=[...read('notice')].filter(([id])=>live.has(id))
    if(remaining.length===data.length)return
    if(remaining.length)localStorage.setItem(keys.notice,JSON.stringify(remaining))
    else localStorage.removeItem(keys.notice)
    updated()
  }catch{}
}
let timer
function feedback(message,undo,source){
  const container=source?.closest('dialog[open]')||document.body
  document.querySelectorAll('.local-feedback').forEach(n=>n.remove())
  const box=document.createElement('div')
  box.className='local-feedback'
  const text=document.createElement('span')
  text.setAttribute('role','status')
  box.append(text)
  container.append(box)
  text.textContent=message
  clearTimeout(timer)
  const close=()=>{
    const focused=box.contains(document.activeElement)
    box.remove()
    if(focused&&source?.isConnected)source.focus({preventScroll:true})
  }
  if(undo){
    const button=document.createElement('button')
    button.type='button'
    button.textContent='Undo'
    button.onclick=()=>{close();undo()}
    box.append(button)
  }
  const dismiss=document.createElement('button')
  dismiss.type='button'
  dismiss.textContent='×'
  dismiss.setAttribute('aria-label','Dismiss')
  dismiss.onclick=close
  box.append(dismiss)
  timer=setTimeout(()=>{if(!box.contains(document.activeElement))close()},undo?15000:4500)
}
function updated(){
  const lists=Object.fromEntries(Object.keys(keys).map(k=>[k,read(k)]))
  const count=Object.values(lists).reduce((n,s)=>n+s.size,0)
  for(const node of document.querySelectorAll('[data-saved-count]'))node.textContent=String(count)
  for(const b of document.querySelectorAll('button[data-local-kind]')){
    b.setAttribute('aria-pressed',String(lists[b.dataset.localKind].has(b.dataset.localId)))
  }
}
function saveButton(kind,id,name,expiry=true){
  const b=document.createElement('button')
  b.type='button'
  b.className='local-save'
  b.dataset.localKind=kind
  b.dataset.localId=id
  b.setAttribute('aria-label','Save '+name)
  b.setAttribute('aria-pressed',String(read(kind).has(id)))
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"><path d="M5 3h14v18l-7-5-7 5z"/></svg>'
  function change(add){
    const saved=read(kind)
    if(add && expiry!==true && expiry<=Date.now()){
      feedback('This item is no longer available.',null,b)
      return
    }
    if(add)saved.set(id,expiry)
    else saved.delete(id)
    try{
      if(saved.size)store(kind).setItem(keys[kind],JSON.stringify(kind==='notice'?[...saved]:[...saved.keys()]))
      else store(kind).removeItem(keys[kind])
    }catch{
      feedback('This browser could not update your saved items.',null,b)
      return
    }
    updated()
    feedback(add?(kind==='service'?'Support saved in this tab.':'Saved on this device.'):'Removed from Saved.',add?null:()=>change(true),b)
    window.dispatchEvent(new CustomEvent('navigator-saved',{detail:{kind,id,add}}))
  }
  b.onclick=()=>change(!read(kind).has(id))
  return b
}
function copyButton(value,label){
  const b=document.createElement('button')
  b.type='button'
  b.className='local-copy'
  b.textContent=label||'Copy link'
  b.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(value)
      feedback('Copied.',null,b)
    }catch{
      window.prompt('Select and copy the text below.',value)
    }
  }
  return b
}
window.NavLocal={area,choose,illustration,updated,feedback,copyButton,reconcileNotices,read,saveButton,serviceButton:(id,name)=>saveButton('service',id,name)}
document.addEventListener('DOMContentLoaded',updated)
window.addEventListener('pageshow',updated)
window.addEventListener('storage',updated)
