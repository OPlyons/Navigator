import {Buffer} from 'node:buffer';
import {triage} from './triage.mjs';

// This Worker has no public editor, release URL, admin key or status lookup.
// The public read model is a view of explicit, privately authorised releases.
const ORIGIN = 'https://navigator.lxportal.space';
const BASE='/api/corkboard';
const MAX_POST=1_890_000;
const DAY=86_400_000;
const AREAS=new Set(['barnet','brent','camden','ealing','hammersmith-fulham','harrow','hillingdon','hounslow','islington','kensington-chelsea','milton-keynes','richmond-upon-thames','surrey','westminster']);
const CATEGORIES=new Set(['Social groups','Events','Free & swaps','Volunteering','Local info','Outdoors']);
const COLOURS=new Set(['yellow','white','mint','pink','lilac','blue','peach']);
const REASONS=new Set(['privacy','spam','harm','outdated','other']);
const INTAKE=['area','category','title','body','place','author','url','colour','alt','company','consent','picture'];
const VALID_ID=/^[a-f0-9]{32}$/;
const HEADERS={'Cache-Control':'private, no-store, max-age=0','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
const reply=(value,status=200,extra={})=>Response.json(value,{status,headers:{...HEADERS,...extra}});
const error=(status,code,message,headers={})=>reply({error:code,message},status,headers);
const invalid=(message='Please check the details and try again.')=>error(400,'invalid',message);
const busy=()=>error(429,'busy','The board is busy. Please try again later.',{'Retry-After':'60'});
const missing=()=>error(404,'missing','This item is unavailable.');
const object=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k));
const field=(value,max,required=false)=>{
 if(typeof value!=='string'||value.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(value))return null;
 const s=value.trim();
 return required&&!s?null:s;
};
function website(value){
 const input=field(value,400);
 if(!input)return input;
 try{
  const u=new URL(input);
  if(u.protocol!=='https:'||u.username||u.password||!/^https:\/\//i.test(input)||/[?#\\\s]/.test(input)||u.href.length>400)return null;
  if(!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/i.test(u.hostname)||/\.(?:local|internal|localhost|test|invalid|lan|home|onion)$/i.test(u.hostname)||u.port)return null;
  return u.href;
 }catch{return null}
}
function pictureValid(pic){
 if(!object(pic,['width','height','pixels']))return false;
 const {width:w,height:h,pixels:s}=pic;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||w>1100||h<1||h>1250||w*h>700000||typeof s!=='string')return false;
 const size=w*h*2, length=Math.ceil(size/3)*4;
 if(s.length!==length)return false;
 const pad=(3-size%3)%3;
 if(pad===1&&!/[AEIMQUYcgkosw048]=$/.test(s))return false;
 if(pad===2&&!/[AQgw]==$/.test(s))return false;
 return s.endsWith('='.repeat(pad))&&!/[^A-Za-z0-9+/]/.test(s.slice(0,length-pad));
}
// Resize only after the published view has returned an active picture.
function thumbnail(source){
 const scale=Math.min(1,280/source.width,350/source.height);
 if(scale===1)return source;
 const width=Math.max(1,Math.floor(source.width*scale)),height=Math.max(1,Math.floor(source.height*scale));
 const src=Buffer.from(source.pixels,'base64'),dest=Buffer.alloc(width*height*2);
 for(let y=0,i=0;y<height;y++){
  const row=Math.floor((y+.5)*source.height/height)*source.width;
  for(let x=0;x<width;x++){
   const k=(row+Math.floor((x+.5)*source.width/width))*2;
   dest[i++]=src[k];dest[i++]=src[k+1];
  }
 }
 return {width,height,pixels:dest.toString('base64')};
}
const mark=(n,hasPicture)=>JSON.stringify([...triage({...n,body:[n.body,n.place,n.alt].join(' ')}),...(n.url?['Check website']:[]),...(hasPicture?['Check image and description']:[])]);
async function limitedBody(req,max){
 if(Number(req.headers.get('Content-Length'))>max)return undefined;
 if(!req.body)return null;
 const reader=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,text='';
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>max){await reader.cancel();return undefined}
   text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
 }catch{return null}
}
async function submit(b,db){
 if(!object(b,INTAKE)||b.consent!==true||b.company!==''||!AREAS.has(b.area)||!CATEGORIES.has(b.category)||!COLOURS.has(b.colour))return invalid();
 if(b.picture!=null&&!pictureValid(b.picture))return invalid('Choose another picture or submit without an attachment.');
 const n={title:field(b.title,70,true),body:field(b.body,700,true),place:field(b.place??'',48),author:field(b.author??'',60),alt:field(b.alt??'',180,!!b.picture),url:website(b.url??'')};
 if(n.url===null)return invalid('Use a public HTTPS website without a query string or fragment.');
 if(Object.values(n).some(v=>v===null)||(!b.picture&&n.alt))return invalid();
 const now=Date.now(),receipt=crypto.randomUUID();
 // One conditional insert and the associated raster form an atomic batch.
 // Workload and storage caps apply across all edge locations, even if permissions
 // or per-location rate controls change.
 const ops=[db.prepare(`INSERT INTO submissions
 (receipt,submitted_at,area,category,title,body,place,author,url,colour,alt,flags,checked_at)
 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?
 WHERE (SELECT count(*) FROM submissions WHERE submitted_at>=?)<40
 AND (SELECT count(*) FROM submissions)<400
 AND (?=0 OR (SELECT count(*) FROM pictures)<96)
 AND NOT EXISTS(SELECT 1 FROM submissions WHERE submitted_at>=? AND area=? AND title=? AND body=?)`).bind(
  receipt,now,b.area,b.category,n.title,n.body,n.place,n.author,n.url,b.colour,n.alt,mark(n,!!b.picture),now,
  now-DAY,b.picture?1:0,now-DAY,b.area,n.title,n.body
 )];
 if(b.picture){
  const {width,height,pixels}=b.picture;
  ops.push(db.prepare('INSERT INTO pictures(receipt,width,height,pixels) SELECT receipt,?,?,? FROM submissions WHERE receipt=?').bind(width,height,pixels,receipt));
 }
 const results=await db.batch(ops);
 if(results[0].meta.changes!==1)return error(429,'capacity','This notice may already be waiting for review, or the board is full. Please try again tomorrow.');
 return reply({receipt},201);
}
async function report(b,db){
 if(!object(b,['id','reason','company'])||b.company!==''||!REASONS.has(b.reason)||typeof b.id!=='string'||!VALID_ID.test(b.id))return invalid();
 await db.prepare('INSERT OR IGNORE INTO reports(id,reason,reported_at) SELECT id,?,? FROM public_notices WHERE id=?').bind(b.reason,Date.now(),b.id).run();
 return reply({ok:true},202);
}
async function handle(req,env){
 const u=new URL(req.url),path=u.pathname;
 if(u.origin!==ORIGIN||u.search||u.hash)return missing();
 const listing=path===BASE, picture=path.match(/^\/api\/corkboard\/(picture|thumbnail)\/([0-9a-f]{32})$/);
 const send=path===BASE+'/submit', flag=path===BASE+'/report';
 if(!listing&&!picture&&!send&&!flag)return missing();
 const method=send||flag?'POST':'GET';
 if(req.method!==method)return error(405,'method','This request is not supported.',{Allow:method});
 if((req.headers.get('origin')&&req.headers.get('origin')!==ORIGIN)||
 (method==='POST'&&req.headers.get('origin')!==ORIGIN)||req.headers.get('Sec-Fetch-Site')==='cross-site')return error(403,'origin','Open the community board on Navigator and try again.');
 const limiter=send?env.SEND_LIMIT:flag?env.REPORT_LIMIT:env.READ_LIMIT;
 const key=req.headers.get('CF-Connecting-IP')||'unknown';
 if(!(await limiter.limit({key})).success)return busy();
 if(listing){
  const {results}=await env.BOARD.prepare(`SELECT id,area,category,title,body,place,author,url,colour,alt,publishedAt,expiresAt,hasPicture
   FROM public_notices ORDER BY publishedAt DESC,id LIMIT 400`).all();
  return reply({notices:results.map(n=>({...n,hasPicture:!!n.hasPicture}))});
 }
 if(picture){
  const record=await env.BOARD.prepare(`SELECT f.width,f.height,f.pixels FROM pictures f
   JOIN publications p ON p.receipt=f.receipt JOIN public_notices active ON active.id=p.id WHERE active.id=?`).bind(picture[2]).first();
  return record?reply(picture[1]==='thumbnail'?thumbnail(record):record):missing();
 }
 if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||req.headers.has('content-encoding'))return error(415,'format','Please submit using the Navigator form.');
 const b=await limitedBody(req,flag?1024:MAX_POST);
 if(b===undefined)return error(413,'size','The picture is too large. Please choose a smaller file.');
 if(!b)return invalid();
 return send?submit(b,env.BOARD):report(b,env.BOARD);
}
// Expired posts disappear on every read. The hourly sweep clears the matching
// private rows and all linked image data, publications and reports.
async function scheduled(controller,env){
 const now=controller.scheduledTime??Date.now(),cutoff=now-28*DAY;
 const db=env.BOARD;
 await db.prepare(`DELETE FROM submissions WHERE receipt IN (
   SELECT s.receipt FROM submissions s LEFT JOIN publications p ON p.receipt=s.receipt
   WHERE COALESCE(p.published_at,s.submitted_at)<=?
 )`).bind(cutoff).run();
 // London reaches 08:00 at 07:00 or 08:00 UTC. Catch up missed checks.
 const hour=Number(new Intl.DateTimeFormat('en-GB',{hourCycle:'h23',hour:'numeric',timeZone:'Europe/London'}).format(now));
 if(hour<8)return;
 const start=now-(hour-8)*3600000-(now%3600000);
 const {results}=await db.prepare(`SELECT receipt,title,body,author,place,url,alt,hasPicture FROM pending_review WHERE checked_at<? ORDER BY checked_at LIMIT 80`).bind(start).all();
 if(results.length)await db.batch(results.map(row=>db.prepare(`UPDATE submissions SET flags=?,checked_at=? WHERE receipt=? AND NOT EXISTS (SELECT 1 FROM publications WHERE receipt=submissions.receipt)`).bind(mark(row,!!row.hasPicture),now,row.receipt)));
}
export default {
 async fetch(request,env){
  try{return await handle(request,env)}
  catch{return error(503,'unavailable','The community board is temporarily unavailable. Please try again later.')}
 },
 scheduled
};
