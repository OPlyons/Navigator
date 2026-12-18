import test from 'node:test';
import assert from 'node:assert/strict';
import {add,validDay,today,instant,expected,occurrences,calendarFile,calendarHold,diaryLink,soon} from '../../site/whats-on/dates.js';
import {matches,parse} from '../../site/whats-on/search.js';
import {namedLocalAreas} from '../../navigator/shared.mjs';
import {validate,loadEvents} from '../../scripts/build-whats-on.mjs';
const now=Date.parse('2026-12-18T10:00:00Z');
test('London civil days and British summer time do not depend on device zone',()=>{
  assert.equal(today(Date.parse('2027-07-10T23:15:00Z')),'2027-07-11');
  assert.equal(instant('2027-03-28','09:00'),Date.parse('2027-03-28T08:00Z'));
  assert.equal(instant('2027-10-31','09:00'),Date.parse('2027-10-31T09:00Z'));
  for(const d of ['2027-03-28','2027-10-31'])assert.ok(Number.isNaN(instant(d,'01:30')));
  assert.equal(add('2028-02-28',1),'2028-02-29');assert.equal(validDay('2027-02-29'),false);
});
test('anchored fortnights, ordinal weekdays, validated term windows and end dates',()=>{
  const r={days:[3],interval:2,from:'2027-01-06',until:'2027-01-31'};
  assert.ok(expected(r,'2027-01-20'));assert.ok(!expected(r,'2027-01-13'));assert.ok(!expected(r,'2027-02-03'));
  assert.ok(expected({days:[6],nth:1},'2027-02-06'));
  assert.ok(expected({days:[5],nth:-1},'2027-01-29'));
  assert.ok(expected({days:[3],nth:[1,3]},'2027-01-20'));
  const school={days:[1,2,3,4,5],terms:[['2027-01-04','2027-02-12']],skip:['2027-01-12']};
  assert.ok(expected(school,'2027-01-11'));assert.ok(!expected(school,'2027-01-12'));
  assert.ok(!expected(school,'2027-02-15'));assert.ok(!expected({days:[1]},'2027-05-03'));
});
test('date overrides, cancellations, closed bookings, expiry, and a strict six-week horizon',()=>{
  const e={id:'unit-test',name:'Test',start:'10:30',end:'11:30',checked:'2026-12-18',rule:{days:[5]},venue:'A'};
  const rows=occurrences([e],now);
  assert.equal(rows.length,5);assert.ok(rows.every(r=>!r.confirmed));assert.equal(rows.at(-1).date,'2027-01-29');
  const dated={...e,dates:['2026-12-25','2027-01-08'],cancelled:['2027-01-08'],changes:{'2026-12-25':{venue:'B',start:'11:00'}}};
  const result=occurrences([dated],now+30*60000);
  assert.equal(result[0].date,'2026-12-25');assert.equal(result[0].venue,'B');assert.equal(result[0].start,'11:00');
  assert.equal(result[0].confirmed,true);assert.ok(!result.some(e=>e.date==='2027-01-08'));
  assert.deepEqual(occurrences([{...dated,deadline:'2026-12-17T23:00Z'},{...dated,status:'cancelled'}],now),[]);
  assert.deepEqual(occurrences([e],Date.parse('2027-01-30')),[]);
});
test('local language parsing and verified filters, including no assumptions for unknowns',()=>{
  const search=s=>parse(s,'2026-12-18',namedLocalAreas);
  assert.deepEqual(search('I want something free to do in Hillingdon tomorrow.'),{area:'hillingdon',cost:'free',date:'2026-12-19',words:[]});
  assert.deepEqual(search('Are there any walking groups in Harrow on Saturday?'),{area:'harrow',category:'walk',day:'6',words:[]});
  assert.deepEqual(search('I would like to meet people but feel anxious about going alone.'),{category:'social',comfort:'small',words:[]});
  assert.deepEqual(search('Find me a creative activity on Tuesday afternoon.'),{category:'art',day:'2',time:'pm',words:[]});
  assert.deepEqual(search('Are there any autism-friendly groups near me?'),{community:'autism',near:true,words:[]});
  assert.deepEqual(search('I want something regular to do every Wednesday.'),{repeat:'regular',day:'3',words:[]});
  assert.equal(search('Where can I go on Christmas Day?').date,'2026-12-25');
  assert.ok(!matches({},{comfort:'together'}));assert.ok(!matches({},{max:'4'}));assert.ok(!matches({},{cost:'free'}));
  assert.ok(matches({price:0,booking:'drop',tags:['wheelchair']},{max:'3',cost:'free',comfort:'small',access:'wheelchair'}));
  assert.ok(!matches({booking:'drop'},{referral:'no-referral'}));
});
test('near-term picks need sufficient travel time and a published drop-in',()=>{
  const e={at:now+35*60000,confirmed:true,booking:'drop'};
  assert.ok(soon(e,now));assert.ok(!soon(e,now,45));assert.ok(!soon({...e,confirmed:false},now));
  assert.ok(!soon({...e,booking:'book'},now));assert.ok(!soon({...e,tags:['referral']},now));
});
test('calendar export preserves uncertainty, UK times and UTF-8 octet limits',()=>{
  const ics=calendarFile([{id:'unit-test',date:'2027-06-02',at:instant('2027-06-02','18:00'),name:'Music, café; '.repeat(15),venue:'A',url:'https://example.org'}],now);
  assert.match(ics,/DTSTART:20270602T170000Z/);assert.match(ics,/STATUS:TENTATIVE/);
  assert.ok(ics.split('\r\n').every(line=>Buffer.byteLength(line)<=75));assert.ok(!ics.includes('DTEND'));
});
test('published catalogue passes validation and contains no duplicate sessions or dangerous links',async()=>{
  const records=await loadEvents(process.cwd());assert.ok(records.length);
  const first=records[0];assert.throws(()=>validate([first,first]));assert.throws(()=>validate([{...first,url:'data:,bad'}]));
  const rows=occurrences(records,Date.parse(records.map(e=>e.checked).sort().at(-1)+'T00:00Z'));
  assert.equal(new Set(rows.map(e=>e.key)).size,rows.length);
  assert.ok(rows.every(e=>!e.confirmed||e.dates.includes(e.date)));
});

test('diary links, private holds and downloads use the selected occurrence and its UK clock',()=>{
  const source={id:'evening-arts',name:'Art & music',start:'19:30',end:'20:45',venue:'Town Hall',url:'https://example.org/group',
    dates:['2027-03-19','2027-04-02'],changes:{'2027-04-02':{start:'17:15',end:'19:00',venue:'New Hall'}}};
  const [march,april]=occurrences([source],now);
  assert.match(calendarFile([calendarHold(march)],now),/DTSTART:20270319T193000Z/);
  const hold=calendarHold(april);
  const google=new URL(diaryLink(hold,'google')).searchParams;
  assert.equal(google.get('dates'),'20270402T161500Z/20270402T180000Z');
  assert.equal(google.get('location'),'New Hall');
  assert.equal(google.get('text'),'Art & music');
  const outlook=new URL(diaryLink(hold,'outlook')).searchParams;
  assert.equal(outlook.get('startdt'),'2027-04-02T16:15:00.000Z');
  assert.equal(outlook.get('enddt'),'2027-04-02T18:00:00.000Z');
  const anonymous=calendarHold(april,60,true);
  const privateFile=calendarFile([anonymous],now);
  assert.match(privateFile,/SUMMARY:Personal appointment/);
  assert.match(privateFile,/TRANSP:OPAQUE/);
  for(const output of [privateFile,diaryLink(anonymous,'google'),diaryLink(anonymous,'outlook')]){
    assert.doesNotMatch(output,/evening-arts|Hall|example\.org|music/);
  }
  assert.equal(april.name,source.name);
});

test('missing times never invent a scheduled duration or reserve an entire day',()=>{
  const rec={id:'example',name:'Gathering',venue:'Hall',url:'https://example.org',dates:['2027-01-07']};
  const [day]=occurrences([rec],now);
  const reminder=calendarHold(day);
  assert.match(calendarFile([reminder],now),/DTSTART;VALUE=DATE:20270107/);
  assert.match(calendarFile([reminder],now),/TRANSP:TRANSPARENT/);
  assert.equal(diaryLink(reminder,'outlook'),'');
  const [timed]=occurrences([{...rec,start:'17:30',status:'check'}],now);
  const file=calendarFile([calendarHold(timed,90)],now);
  assert.match(file,/DTEND:20270107T190000Z/);
  assert.match(file,/STATUS:TENTATIVE/);
  assert.match(file,/Check first/);
  assert.match(file.replace(/\r\n /g,''),/90 minute hold/);
  assert.doesNotMatch(calendarFile([timed],now),/DTEND|0 minute hold/);
  assert.equal(timed.finish,null);
});

import {eventFeeds} from '../../scripts/build-event-feeds.mjs';
import {organiserFor} from '../../site/whats-on/organisers.js';

const activity={
  id:'willow-recovery',name:'Willow Circle',org:'Mind in Harrow',area:'harrow',category:'peer',
  venue:'Willow Hall',description:'Peer support at Willow Hall',checked:'2026-12-18',
  url:'https://example.org/willow',link:'https://booking.example.org/group',
  join:'Ask for Jo',contact:'jo@example.org',notes:'Use the garden gate.',
  start:'10:00',end:'11:00',dates:['2027-03-19','2027-04-02']
};

function feedFor(files,scope,neutral=false){
  const variants=[...files].filter(([name])=>name.endsWith('-'+scope+'.ics'));
  assert.equal(variants.length,2,'expected named and neutral feeds for '+scope);
  const pair=variants.find(([,ics])=>ics.includes('Personal appointment')===neutral);
  assert.ok(pair,'missing '+(neutral?'neutral':'named')+' feed for '+scope);
  return pair;
}

function feedEntries(ics){
  const unfolded=ics.replace(/\r\n[ \t]/g,'');
  return [...unfolded.matchAll(/BEGIN:VEVENT\r\n([\s\S]*?)END:VEVENT/g)].map(([,block])=>
    Object.fromEntries(block.trim().split('\r\n').map(line=>{
      const i=line.indexOf(':');
      return [line.slice(0,i),line.slice(i+1)];
    })));
}

test('subscription feeds preserve UK wall times across BST and keep neutral URLs and entries free of activity details',()=>{
  const files=new Map(eventFeeds(activity,now));
  assert.equal(files.size,6);
  for(const neutral of [false,true]){
    const [,series]=feedFor(files,'all',neutral);
    const rows=feedEntries(series);
    assert.deepEqual(rows.map(e=>e.DTSTART),['20270319T100000Z','20270402T090000Z']);
    assert.deepEqual(rows.map(e=>e.DTEND),['20270319T110000Z','20270402T100000Z']);
    assert.notEqual(rows[0].UID,rows[1].UID);
    for(const scope of ['all',...activity.dates]){
      const [name,ics]=feedFor(files,scope,neutral);
      assert.doesNotMatch(name,/willow|recovery|harrow|mind/i);
      assert.ok(ics.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
      if(neutral){
        assert.doesNotMatch(ics.replace(/\r\n[ \t]/g,''),/willow|recovery|peer support|harrow|mind in|garden gate|ask for jo|example\.org|^LOCATION:|^URL:/im);
      }
      const events=feedEntries(ics);
      assert.equal(events.length,scope==='all'?2:1);
      for(const e of events)assert.equal(e.SUMMARY,neutral?'Personal appointment':activity.name);
    }
  }
});

test('a revised time or cancellation updates the same subscription URL and UID with a later sequence',()=>{
  const date=activity.dates[1];
  const revised={...activity,changes:{[date]:{start:'12:00',end:'13:00'}}};
  const original=new Map(eventFeeds(activity,now));
  const edited=new Map(eventFeeds(revised,now+60000));
  const cancelled=new Map(eventFeeds({...revised,dates:[activity.dates[0]],cancelled:[date]},now+120000));
  const withdrawn=new Map(eventFeeds({...revised,status:'cancelled'},now+120000));
  for(const neutral of [false,true]){
    const [name,ics]=feedFor(original,date,neutral);
    const [first]=feedEntries(ics);
    assert.ok(first.UID);
    assert.match(first.SEQUENCE,/^\d+$/);
    assert.equal(first.STATUS,'CONFIRMED');
    const [later]=feedEntries(edited.get(name));
    assert.equal(later.UID,first.UID);
    assert.equal(later.DTSTART,'20270402T110000Z');
    assert.ok(+later.SEQUENCE>+first.SEQUENCE);
    for(const feeds of [cancelled,withdrawn]){
      const [last]=feedEntries(feeds.get(name));
      assert.equal(last.UID,first.UID);
      assert.equal(last.STATUS,'CANCELLED');
      assert.equal(last.TRANSP,'TRANSPARENT');
      assert.ok(+last.SEQUENCE>+later.SEQUENCE);
      if(neutral)assert.doesNotMatch(feeds.get(name),/willow|harrow|example\.org/i);
    }
    const [seriesName]=feedFor(original,'all',neutral);
    const [,initial]=feedEntries(original.get(seriesName));
    const [kept,removed]=feedEntries(cancelled.get(seriesName));
    assert.equal(kept.STATUS,'CONFIRMED');
    assert.equal(removed.STATUS,'CANCELLED');
    assert.equal(removed.UID,initial.UID);
  }
});

test('booking closure preserves diary entries and a pause releases time without cancelling the date',()=>{
  const e={...activity,dates:['2027-01-08'],deadline:'2026-12-17T18:00:00Z'};
  assert.deepEqual(occurrences([e],now),[]);
  const [name,ics]=feedFor(new Map(eventFeeds(e,now)),e.dates[0]);
  const [booked]=feedEntries(ics);
  assert.equal(booked.STATUS,'CONFIRMED');
  const paused=new Map(eventFeeds({...e,status:'paused'},now));
  const [hold]=feedEntries(paused.get(name));
  assert.equal(hold.UID,booked.UID);
  assert.equal(hold.STATUS,'TENTATIVE');
  assert.equal(hold.TRANSP,'TRANSPARENT');
});

test('rule feeds honour skipped weeks, the holiday break and the six-week check window',()=>{
  const e={...activity,dates:[],rule:{days:[5],from:'2026-12-19',skip:['2027-01-15']}};
  const feeds=new Map(eventFeeds(e,now));
  const [,ics]=feedFor(feeds,'all');
  assert.doesNotMatch(ics,/^RRULE:/m);
  const active=feedEntries(ics).filter(row=>row.STATUS!=='CANCELLED');
  assert.deepEqual(active.map(row=>row.DTSTART),['20270108T100000Z','20270122T100000Z','20270129T100000Z']);
  assert.ok(active.every(row=>row.STATUS==='TENTATIVE'));
  const [,skipped]=feedFor(feeds,'2027-01-15');
  assert.equal(feedEntries(skipped)[0].STATUS,'CANCELLED');
});

test('organiser filters use the credited organisation, including local Mind partners',()=>{
  const selected={organisations:['Mind']};
  for(const org of ['Mind BLMK','Islington Mind – Outcome','Voice Collective, Mind in Camden','Mind in Hillingdon & Hillingdon Libraries']){
    const e={org,area:'harrow'};
    const brand=organiserFor(e);
    assert.equal(brand,'Mind');
    assert.ok(matches({...e,brand},selected));
    assert.ok(matches({...e,brand},{organisations:['NHS','Mind']}));
    assert.ok(!matches({...e,brand},{...selected,area:'brent'}));
  }
  for(const org of ['Sport in Mind','Mindful Movement','Hillingdon Libraries','CNWL']){
    const e={org,name:'Mind in Harrow',venue:'Mind in Harrow',resourceId:'harrow-mind',url:'https://www.mind.org.uk/'};
    const brand=organiserFor(e);
    assert.notEqual(brand,'Mind');
    assert.ok(!matches({...e,brand},selected));
    assert.ok(matches({...e,brand},{organisations:[]}));
  }
});

test('natural searches use explicit access, first-visit, age and booking evidence',()=>{
  const queries=[
    ['Can I attend on my own?',{comfort:'alone'}],
    ['Can just watch',{comfort:'observe'}],
    ['Can I bring someone?',{comfort:'together'}],
    ['No referral needed',{referral:'no-referral'}],
    ['Family-friendly drop-in',{age:'family',booking:'drop'}],
    ['Older adults online only',{age:'older',mode:'online'}],
    ['Hearing support',{access:'hearing'}],
    ['Quiet or sensory provision',{access:'quiet'}],
    ['Wheelchair-accessible hybrid events',{access:'wheelchair',mode:'hybrid'}],
    ['One-off, book first',{repeat:'once',booking:'book'}],
  ];
  for(const [q,expected] of queries){
    const f=parse(q,'2026-12-18',namedLocalAreas);
    assert.deepEqual(f,{...expected,words:[]},q);
    assert.equal(matches({text:''},f),false,q);
  }
});

test('price and duration caps use published values and preserve strict penny limits',()=>{
  const search=q=>parse(q,'2026-12-18',namedLocalAreas);
  assert.deepEqual(search('£5 or less'),{max:'5',words:[]});
  assert.deepEqual(search('Up to £5 in Hillingdon'),{area:'hillingdon',max:'5',words:[]});
  assert.deepEqual(search('Under £5'),{max:'4.99',words:[]});
  assert.deepEqual(search('under £5.50'),{max:'5.49',words:[]});
  assert.ok(matches({price:4.99},search('under £5')));
  assert.ok(!matches({price:5},search('under £5')));
  assert.ok(!matches({},search('£5 or less')));
  for(const [q,limit] of [['up to 30 minutes',30],['an hour or less',60],['up to 1 hour 30 minutes',90],['2 hours or less',120]]){
    const f=search(q);
    assert.deepEqual(f,{duration:String(limit),words:[]});
    assert.ok(matches({at:now,finish:now+limit*60000},f));
    assert.ok(!matches({at:now,finish:now+(limit+1)*60000},f));
    for(const partial of [{at:now,finish:null},{at:null,finish:now},{at:now,finish:now},{}])assert.ok(!matches(partial,f));
  }
  assert.deepEqual(search('Free in Harrow for an hour or less'),{area:'harrow',duration:'60',cost:'free',words:[]});
});

test('multiple boroughs, named weekends, weekdays and festive searches stay distinct',()=>{
  const search=(q,date='2026-12-18')=>parse(q,date,namedLocalAreas);
  const f=search('Harrow or Brent');
  assert.deepEqual(f,{areas:namedLocalAreas('Brent Harrow'),words:[]});
  assert.ok(matches({area:'harrow'},f) && matches({area:'brent'},f) && !matches({area:'camden'},f));
  assert.deepEqual(search('K&C'),{area:'kensington-chelsea',words:[]});
  assert.deepEqual(search('Free next weekend'),{view:'nextWeekend',cost:'free',words:[]});
  assert.deepEqual(search('This weekend'),{view:'weekend',words:[]});
  assert.deepEqual(search('Next week'),{view:'next',words:[]});
  assert.deepEqual(search('Saturday'),{day:'6',words:[]});
  assert.deepEqual(search('This Saturday'),{date:'2026-12-19',words:[]});
  assert.deepEqual(search('Next Monday afternoon'),{date:'2026-12-21',time:'pm',words:[]});
  assert.deepEqual(search('Next Friday'),{date:'2026-12-25',words:[]});
  assert.deepEqual(search('Christmas Eve'),{date:'2026-12-24',words:[]});
  assert.deepEqual(search('Christmas Day','2026-12-25'),{date:'2026-12-25',words:[]});
  assert.deepEqual(search('Christmas Day','2026-12-26'),{date:'2027-12-25',words:[]});
  assert.deepEqual(search('Christmas Eve','2026-12-25'),{date:'2027-12-24',words:[]});
});
