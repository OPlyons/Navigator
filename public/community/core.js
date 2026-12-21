export const areas={
  barnet:'Barnet', brent:'Brent', camden:'Camden', ealing:'Ealing',
  'hammersmith-fulham':'Hammersmith and Fulham', harrow:'Harrow', hillingdon:'Hillingdon',
  hounslow:'Hounslow', islington:'Islington', 'kensington-chelsea':'Kensington and Chelsea',
  'milton-keynes':'Milton Keynes', 'richmond-upon-thames':'Richmond upon Thames',
  surrey:'Surrey', westminster:'Westminster'
}
export const categories={'Social groups':'group','Events':'calendar','Free & swaps':'gift','Volunteering':'heart','Local info':'info','Outdoors':'leaf'}
export const colours={yellow:'Butter yellow',white:'White',mint:'Mint',pink:'Pink',lilac:'Lilac',blue:'Sky blue',peach:'Peach'}
export const areaLabel=key=>Object.hasOwn(areas,key)?areas[key]:'All areas'
export const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)
export const DAY=86400000

export function website(value){
  if(!value)return ''
  const invalid=()=>{throw new Error('Use a public website starting with https:// and remove anything from ? or # onwards.')}
  let url
  try{url=new URL(value)}catch{invalid()}
  if(url.protocol!=='https:'||url.username||url.password||url.port||!/^https:\/\//i.test(value)||
     /[?#\\\s]/.test(value)||url.href.length>400||
     !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/i.test(url.hostname)||
     /\.(?:local|internal|localhost|test|invalid|lan|home|onion)$/i.test(url.hostname))invalid()
  return url.href
}

// Only copy fields displayed on the public board. Never render a notice after its deadline.
export function unpack(notices,now=Date.now()){
  if(!Array.isArray(notices))throw Error('Notice list unavailable')
  const result=[]
  for(const item of notices){
    const {id,area,category,title,body,colour,publishedAt,expiresAt}=item
    if(!Number.isSafeInteger(expiresAt)||!Number.isSafeInteger(publishedAt)||!validId(id)||
      !Object.hasOwn(areas,area)||!Object.hasOwn(categories,category)||!Object.hasOwn(colours,colour)||
      typeof title!=='string'||typeof body!=='string')throw Error('Notice unavailable')
    if(expiresAt<=now||publishedAt>now||publishedAt+28*DAY<=now)continue
    const field=key=>typeof item[key]==='string'?item[key]:''
    let url=''
    try{url=website(field('url'))}catch{}
    result.push({id,area,category,title,body,colour,url,publishedAt,expiresAt:Math.min(expiresAt,publishedAt+28*DAY),
      hasPicture:item.hasPicture===true||item.hasPicture===1,alt:field('alt'),author:field('author'),place:field('place')})
  }
  return result.sort((a,b)=>b.publishedAt-a.publishedAt)
}

export function matches(notices,filter,saved){
  const fold=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase()
  const terms=fold(filter.search.trim()).split(/\s+/)
  return notices.filter(n=>{
    if((filter.area!=='all'&&n.area!==filter.area)||(filter.category&&n.category!==filter.category)||(filter.saved&&!saved.has(n.id)))return false
    const words=fold([n.title,n.body,n.category,n.place,areas[n.area],n.author,n.alt].join(' '))
    return terms.every(t=>words.includes(t))
  })
}

export async function api(suffix='',payload,signal){
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),payload?45000:20000)
  const relay=()=>controller.abort()
  if(signal?.aborted)controller.abort()
  signal?.addEventListener('abort',relay,{once:true})
  try{
    const response=await fetch('/api/corkboard'+suffix,{
      method:payload?'POST':'GET', headers:payload?{'Content-Type':'application/json'}:{},
      body:payload?JSON.stringify(payload):undefined, signal:controller.signal, referrerPolicy:'same-origin',referrer:'/community/',
      mode:'same-origin',credentials:'omit',cache:'no-store',redirect:'error'
    })
    const value=await response.json().catch(()=>null)
    if(!value||!response.ok){
      const problem=typeof value?.message==='string'?value.message:''
      throw new Error(problem||'The corkboard is unavailable. Please try again later.')
    }
    return value
  }finally{
    clearTimeout(timeout)
    signal?.removeEventListener('abort',relay)
  }
}
