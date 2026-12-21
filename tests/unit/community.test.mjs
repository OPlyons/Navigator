import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testDatabase} from '../local-board.mjs';
import worker from '../../community/worker.mjs';
import {unpack} from '../../public/community/core.js';

const origin='https://navigator.lxportal.space';
const api=origin+'/api/corkboard';
const day=86_400_000;
const sample={
  area:'hillingdon', category:'Events', colour:'yellow', title:'Library craft morning',
  body:'Bring your knitting to the library on Saturdays at 10 am. All materials are free.',
  place:'Uxbridge',author:'Craft club',url:'',alt:'',picture:null,company:'',consent:true
};
const photo={width:4,height:3,pixels:Buffer.alloc(24,117).toString('base64')};
const withPicture={...sample,alt:'Wool and knitting needles on a table',picture:photo};

// All requests run locally against the real Worker and migration. No Cloudflare calls.
function localBoard(t){
  const {db,env}=testDatabase();
  t.after(()=>db.close());
  const tasks=[];
  const context={waitUntil(promise){tasks.push(promise);}};
  async function request(path='',payload,headers={}){
    const post=payload!==undefined;
    const init={headers:{'CF-Connecting-IP':'192.0.2.50',...(post?{Origin:origin,'Content-Type':'application/json'}:{}),...headers}};
    if(post)Object.assign(init,{method:'POST',body:JSON.stringify(payload)});
    const result=await worker.fetch(new Request(api+path,init),env,context);
    await Promise.all(tasks.splice(0));
    return result;
  }
  async function submit(post=sample){
    const response=await request('/submit',post);
    assert.equal(response.status,201);
    const reply=await response.json();
    assert.match(reply.receipt,/^[a-f0-9-]{36}$/i);
    assert.deepEqual(Object.keys(reply),['receipt']);
    return reply.receipt;
  }
  async function published(){
    const response=await request();
    assert.equal(response.status,200);
    assert.match(response.headers.get('Cache-Control')||'',/no-store/i);
    return (await response.json()).notices;
  }
  async function scheduled(scheduledTime=Date.now()){
    await worker.scheduled({scheduledTime},env,context);
    await Promise.all(tasks.splice(0));
  }
  return {db,env,request,submit,published,scheduled};
}

test('Community notices and pictures stay private through submission and automatic checks',async t=>{
  const {request,submit,published,scheduled}=localBoard(t);
  const receipt=await submit(withPicture);
  await submit({...sample,title:'Volunteer group'});
  assert.deepEqual(await published(),[]);
  assert.equal((await request('/picture/'+receipt)).status,404);
  await scheduled();
  assert.deepEqual(await published(),[]);
  assert.equal((await request('/picture/'+receipt)).status,404);
});

test('Only the public request format is accepted and no approval action is exposed',async t=>{
  const {db,request,published}=localBoard(t);
  for(const fields of [
    {approved:true},{status:'published'},{publishedAt:Date.now()},{id:'one'},
    {company:'Autofilled'},{consent:false},{consent:'yes'},{area:'all'},{category:'Other'},{colour:'grey'},
    {title:''},{body:' '},{title:'x'.repeat(71)},{body:'x'.repeat(701)},
    {url:'http://example.org/'},{url:'https://example.org/?tracking=private'},
    {url:'https://127.0.0.1/'},{url:'https://name@example.org/'}
  ]){
    const response=await request('/submit',{...sample,...fields});
    assert.ok(response.status>=400&&response.status<500,Object.keys(fields).join(', '));
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM submissions').get().n,0);
  for(const [route,payload] of [['/submit'],['/report'],['/review'],['/approve',{}],['/publish',{}]]){
    const r=await request(route,payload);
    assert.ok([404,405].includes(r.status),route);
  }
  assert.deepEqual(await published(),[]);
});

test('Invalid attachment data and missing descriptions fail before saving',async t=>{
  const {db,request,published}=localBoard(t);
  for(const picture of [
    {...photo,width:0},{...photo,width:1101},{...photo,height:2.5},
    {...photo,pixels:photo.pixels.slice(4)},{...photo,pixels:'!'.repeat(32)},
    {...photo,filename:'unprocessed.pdf'},{type:'image/png',data:'missing pixels'}
  ])assert.ok([400,413,422].includes((await request('/submit',{...withPicture,picture})).status));
  assert.ok([400,422].includes((await request('/submit',{...withPicture,alt:''})).status));
  assert.equal((await request('/submit',{...sample,body:'x'.repeat(1_900_000)})).status,413);
  assert.equal(db.prepare('SELECT count(*) AS n FROM submissions').get().n,0);
  assert.deepEqual(await published(),[]);
});

test('Community API rejects unrelated origins and respects limits and unavailable storage',async t=>{
  const {request,env,published}=localBoard(t);
  assert.equal((await request('/submit',sample,{Origin:'https://elsewhere.example'})).status,403);
  assert.ok([400,415].includes((await request('/submit',sample,{'Content-Type':'text/plain'})).status));
  env.SEND_LIMIT.limit=async()=>({success:false});
  assert.equal((await request('/submit',sample)).status,429);
  assert.deepEqual(await published(),[]);
  env.BOARD=null;
  assert.equal((await request()).status,503);
});

function release(db,receipt){
  return db.prepare('INSERT INTO publications(receipt) VALUES (?) RETURNING id').get(receipt).id;
}

test('Public responses contain only released notices and no private receipt, flags or picture payload',async t=>{
  const {db,request,submit,published}=localBoard(t);
  const receipt=await submit(withPicture);
  await submit({...sample,title:'Unpublished notice'});
  const id=release(db,receipt);
  const rows=await published();
  assert.equal(rows.length,1);
  assert.equal(rows[0].id,id);
  assert.notEqual(id,receipt);
  assert.deepEqual(Object.keys(rows[0]).sort(),
    ['id','area','category','title','body','place','author','url','colour','alt','publishedAt','expiresAt','hasPicture'].sort());
  const [post]=unpack(rows);
  assert.equal(post.title,withPicture.title);
  assert.equal(post.alt,withPicture.alt);
  assert.equal(post.hasPicture,true);
  assert.equal(post.expiresAt-post.publishedAt,28*day);
  assert.equal(db.prepare('SELECT count(*) AS n FROM pending_review').get().n,1);
  const picture=await request('/picture/'+id);
  assert.equal(picture.status,200);
  assert.match(picture.headers.get('Cache-Control')||'',/no-store/i);
  assert.deepEqual(await picture.json(),photo);
  assert.equal((await request('/picture/'+receipt)).status,404);
});

test('A report hides the notice and picture immediately and only owner action can restore visibility',async t=>{
  const {db,request,submit,published,scheduled}=localBoard(t);
  const id=release(db,await submit(withPicture));
  const report={id,reason:'privacy',company:''};
  assert.equal((await request('/report',{...report,reason:'unrecognised'})).status,400);
  assert.equal((await request('/report',report,{Origin:'https://elsewhere.example'})).status,403);
  const [before]=await published();
  assert.equal((await request('/report',report)).status,202);
  assert.deepEqual(await published(),[]);
  assert.equal((await request('/picture/'+id)).status,404);
  assert.equal((await request('/thumbnail/'+id)).status,404);
  await scheduled();
  assert.deepEqual(await published(),[]);
  assert.equal(db.prepare('SELECT reason FROM reports WHERE id=?').get(id).reason,'privacy');
  db.prepare('DELETE FROM reports WHERE id=?').run(id);
  assert.deepEqual(await published(),[before]);
});

test('28 days run from publication. Both expired and stale pending rows are purged, including pictures and reports',async t=>{
  const {db,request,submit,published,scheduled}=localBoard(t);
  const receipt=await submit(withPicture);
  const id=release(db,receipt);
  const stale=await submit({...withPicture,title:'Old submission'});
  const reported=release(db,await submit({...withPicture,title:'Hidden submission'}));
  assert.equal((await request('/report',{id:reported,reason:'outdated',company:''})).status,202);
  db.prepare('UPDATE submissions SET submitted_at=unixepoch()*1000-? WHERE receipt=?').run(29*day,receipt);
  await scheduled();
  assert.equal((await published())[0].id,id);
  db.prepare('UPDATE submissions SET submitted_at=unixepoch()*1000-?').run(29*day);
  db.prepare('UPDATE publications SET published_at=unixepoch()*1000-?').run(28*day);
  // Read paths must respect the deadline even between cleanup runs.
  assert.deepEqual(await published(),[]);
  assert.equal((await request('/picture/'+id)).status,404);
  assert.equal((await request('/thumbnail/'+id)).status,404);
  assert.equal(db.prepare('SELECT * FROM pending_review WHERE receipt=?').get(stale),undefined);
  await scheduled();
  for(const table of ['submissions','pictures','publications','reports']){
    assert.equal(db.prepare('SELECT count(*) AS n FROM '+table).get().n,0,table);
  }
});

test('An attachment storage failure rolls back the notice, without leaking internal errors',async t=>{
  const {db,request}=localBoard(t);
  db.exec("CREATE TRIGGER fail_picture BEFORE INSERT ON pictures BEGIN SELECT RAISE(ABORT,'internal fixture failure'); END");
  const r=await request('/submit',withPicture);
  assert.equal(r.status,503);
  assert.doesNotMatch(await r.text(),/internal fixture failure/);
  assert.equal(db.prepare('SELECT count(*) AS n FROM submissions').get().n,0);
});

test('The full attachment size fits, but duplicate or over-cap submissions cannot store orphan pictures',async t=>{
  const {db,request,submit}=localBoard(t);
  const picture={width:700,height:1000,pixels:Buffer.alloc(1_400_000,6).toString('base64')};
  const id=release(db,await submit({...withPicture,picture}));
  const response=await request('/picture/'+id);
  assert.equal(response.status,200);
  assert.equal((await response.json()).pixels.length,picture.pixels.length);
  const thumb=await (await request('/thumbnail/'+id)).json();
  assert.equal(thumb.height,350);
  assert.ok(Math.abs(thumb.width-245)<=1);
  assert.equal(thumb.pixels,Buffer.alloc(thumb.width*thumb.height*2,6).toString('base64'));
  assert.equal((await request('/submit',withPicture)).status,429);
  for(let i=1;i<40;i++)await submit({...sample,title:'Other notice '+i});
  assert.equal((await request('/submit',{...withPicture,title:'Extra notice'})).status,429);
  assert.equal(db.prepare('SELECT count(*) AS n FROM submissions').get().n,40);
  assert.equal(db.prepare('SELECT count(*) AS n FROM pictures').get().n,1);
});

test('The London morning check refreshes pending flags once per day and never publishes',async t=>{
  const {db,submit,scheduled,published}=localBoard(t);
  const receipt=await submit(withPicture);
  const row=()=>db.prepare('SELECT flags,checked_at FROM submissions WHERE receipt=?').get(receipt);
  const year=new Date().getUTCFullYear()+1;
  // Dates ahead of the machine clock keep the fixture in the time-limited SQLite review view.
  for(const date of ['-01-15T08:00:00Z','-07-15T07:00:00Z']){
    const morning=Date.parse(year+date);
    db.prepare("UPDATE submissions SET submitted_at=?,checked_at=?,flags='[]' WHERE receipt=?").run(morning-day,morning-day,receipt);
    await scheduled(morning-3600000);
    assert.equal(row().checked_at,morning-day);
    await scheduled(morning);
    assert.equal(row().checked_at,morning);
    assert.match(row().flags,/image/i);
    await scheduled(morning+3600000);
    assert.equal(row().checked_at,morning);
    assert.deepEqual(await published(),[]);
  }
});

import {editDraft,releaseReviewed,previewPng} from '../../maintenance/community/review.mjs';
import {inflateSync} from 'node:zlib';

test('The private editor publishes exactly the reviewed copy, once, without stale edits',async t=>{
  const {db,submit,published}=localBoard(t);
  const query=({sql,params})=>db.prepare(sql).all(...params);
  const receipt=await submit();
  const read=()=>db.prepare('SELECT * FROM pending_review WHERE receipt=?').get(receipt);
  const original=read();
  assert.throws(()=>editDraft(original,{receipt:'another'}));
  assert.throws(()=>editDraft(original,{url:'javascript:void(0)'}));
  const correction=editDraft(original,{title:"Saturday's craft morning"});
  assert.equal(query(correction).length,1);
  assert.equal(query(correction).length,0);
  assert.equal(query(releaseReviewed(original)).length,0);
  assert.deepEqual(await published(),[]);
  const updated=read();
  const approved=releaseReviewed(updated);
  const rows=query(approved);
  assert.equal(rows.length,1);
  assert.equal(query(approved).length,0);
  assert.equal(query(editDraft(updated,{body:'Changed after release'})).length,0);
  const [notice]=await published();
  assert.equal(notice.id,rows[0].id);
  assert.equal(notice.title,"Saturday's craft morning");
  assert.equal(notice.body,original.body);
  assert.equal(notice.expiresAt-notice.publishedAt,28*day);
});
test('Picture review requires the exact attachment and creates an inert PNG preview',async t=>{
  const {db,submit,published}=localBoard(t);
  const receipt=await submit(withPicture);
  const read=()=>db.prepare('SELECT * FROM pending_review WHERE receipt=?').get(receipt);
  const row=read();
  const query=({sql,params})=>db.prepare(sql).all(...params);
  assert.throws(()=>releaseReviewed(row),/separate review/);
  const decision=releaseReviewed(row,row.pictureKey);
  db.prepare('DELETE FROM pictures WHERE receipt=?').run(receipt);
  db.prepare('INSERT INTO pictures(receipt,width,height,pixels) VALUES(?,1,1,?)').run(receipt,'+AA=');
  assert.equal(query(decision).length,0);
  const latest=read();
  assert.throws(()=>releaseReviewed(latest,row.pictureKey));
  const png=previewPng(db.prepare('SELECT * FROM pictures WHERE receipt=?').get(receipt));
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.deepEqual([...inflateSync(png.subarray(41,41+png.readUInt32BE(33)))],[0,255,0,0]);
  assert.throws(()=>previewPng({...photo,pixels:'invalid'}));
  assert.equal(query(releaseReviewed(latest,latest.pictureKey)).length,1);
  assert.equal((await published()).length,1);
});
