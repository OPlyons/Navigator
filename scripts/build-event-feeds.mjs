import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {add,expected,session,calendarHold,calendarFile,today} from '../site/whats-on/dates.js';

// Public, stable addresses. A neutral link does not spell out an activity
// name in calendar logs. It is not a secret or an access control mechanism.
function feedId(e,neutral){
  return createHash('sha256').update((neutral?'neutral/':'activity/')+e.id).digest('hex').slice(0,24);
}

function feedHold(row,neutral,id){
  const hold=calendarHold(row,60,neutral);
  if(neutral)hold.id=id;
  const cancelled=row.status==='cancelled' || row.cancelled?.includes(row.date) ||
    (row.rule?.skip?.includes(row.date) && !row.dates?.includes(row.date));
  if(cancelled || row.status==='paused'){
    hold.withdrawn=true;
    hold.isCancelled=!!cancelled;
    hold.confirmed=false;
    hold.title=(cancelled?'Cancelled — ':'Check first · listing paused — ')+(neutral?'Personal appointment':row.name);
    hold.details=cancelled?'This session has been cancelled.':'This listing is paused. Check with the organiser before travelling.';
  }
  return hold;
}

export function* eventFeeds(e,now=Date.now()){
  // Keep subscribed dates through booking cut-offs. Preserve explicit
  // cancellations even after a rule changes or a date is no longer advertised.
  const dates=new Set([...(e.dates||[]),...(e.cancelled||[]),...(e.rule?.skip||[])]);
  if(e.rule){
    const stop=add(e.checked,42);
    for(let d=e.checked;d<=stop;d=add(d,1))if(expected(e.rule,d))dates.add(d);
  }
  const cutoff=add(today(now),-42);
  const rows=[...dates].filter(d=>d>=cutoff).sort().map(d=>session(e,d)).filter(Boolean);
  for(const neutral of [false,true]){
    const id=feedId(e,neutral);
    const title=neutral?'Personal appointment':e.name;
    const holds=rows.map(row=>feedHold(row,neutral,id));
    for(const hold of holds){
      yield [id+'-'+hold.date+'.ics',calendarFile([hold],now,title+' · '+hold.date)];
    }
    // A break in the normal schedule is not an advertised event. Supersede
    // any single-date link, but only list explicit cancellations in a series.
    // Keep the series URL when only one date remains.
    const listed=holds.filter(h=>!e.rule?.skip?.includes(h.date) || e.dates?.includes(h.date) || e.cancelled?.includes(h.date));
    yield [id+'-all.ics',calendarFile(listed,now,title)];
  }
}

export async function buildEventFeeds(events,folder,now=Date.now()){
  const dir=path.join(folder,'feeds');
  await fs.mkdir(dir,{recursive:true});
  const names=new Set();
  const batch=[];
  for(const e of events){
    e.feedId=feedId(e,false);
    e.neutralFeedId=feedId(e,true);
    for(const [file,ics] of eventFeeds(e,now)){
      if(names.has(file))throw Error('Duplicate calendar subscription '+file);
      names.add(file);
      batch.push(fs.writeFile(path.join(dir,file),ics));
      if(batch.length>=64)await Promise.all(batch.splice(0));
    }
  }
  await Promise.all(batch);
  console.log('Calendar subscription files:',names.size);
}
