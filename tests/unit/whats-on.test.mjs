import test from 'node:test';
import assert from 'node:assert/strict';
import {add,validDay,today,instant,expected,occurrences,calendarFile,soon} from '../../site/whats-on/dates.js';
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
