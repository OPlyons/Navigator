// Date arithmetic uses civil days. Only convert to instants for expiry and exports.
const timezone = 'Europe/London';
const calendar = new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
const clock = new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
const dateLabel = new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
export const today = (now = Date.now()) => calendar.format(now);
export const add = (day,n) => new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10);
export const validDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && add(d,0)===d;
export const weekday = d => new Date(d).getUTCDay() || 7;
export const monday = d => add(d,1-weekday(d));
export const dateText = day => dateLabel.format(Date.parse(day));
export const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const times = new Map();
export function instant(day,time) {
  const key = day+'T'+time;
  if(!times.has(key)){
    const utc=Date.parse(key+':00Z');
    // No guess when a local clock time is missing or ambiguous at a transition.
    const hits=[utc,utc-3600000].filter(n=>clock.format(n)===time && today(n)===day);
    times.set(key,hits.length===1 ? hits[0] : NaN);
  }
  return times.get(key);
}
// England and Wales, https://www.gov.uk/bank-holidays. Refresh during weekly review.
const holidays = new Set(('2026-12-25 2026-12-28 2027-01-01 2027-03-26 2027-03-29 2027-05-03 2027-05-31 2027-08-30 2027-12-27 2027-12-28 2028-01-03 2028-04-14 2028-04-17 2028-05-01 2028-05-29 2028-08-28 2028-12-25 2028-12-26 2029-01-01 2029-03-30 2029-04-02 2029-05-07 2029-05-28 2029-08-27 2029-12-25 2029-12-26').split(' '));
export function expected(rule,d) {
  if(!rule || d<rule.from || d>rule.until || rule.skip?.includes(d))return false;
  const mmdd=d.slice(5);
  if(holidays.has(d) || mmdd>='12-24' || mmdd<='01-03')return false;
  const day=weekday(d);
  if(!rule.days.includes(day))return false;
  if(rule.terms && !rule.terms.some(([a,b])=>d>=a && d<=b))return false;
  if(rule.interval===2 && (Date.parse(monday(d))-Date.parse(monday(rule.from)))%1209600000!==0)return false;
  if(rule.nth){
    const n=Math.ceil(Number(d.slice(-2))/7);
    if(![rule.nth].flat().some(k=>k===n || (k===-1 && add(d,7).slice(0,7)!==d.slice(0,7))))return false;
  }
  return true;
}
export function frequency(e){
  if(!e.rule)return e.dates.length>1?'Selected dates':'One-off';
  const r=e.rule;
  const ord={1:'First',2:'Second',3:'Third',4:'Fourth',5:'Fifth','-1':'Last'};
  const pattern=r.nth?[r.nth].flat().map(i=>ord[i]).join(' and '):r.interval===2?'Every other':'Every';
  return pattern+' '+r.days.map(n=>days[n-1]).join(', ')+(r.nth?' of the month':'')+(r.terms?' during term':'')+(r.until?' until '+dateText(r.until):'');
}
export const regular = e => !!(e.rule || e.dates?.length>1 || e.series);
// Both the browser and subscribed calendars must apply the same overrides
// and London clock rules. Booking and expiry filters belong to browsing only.
export function session(e,d){
  const row={...e,...e.changes?.[d],date:d,key:e.id+'@'+d,confirmed:!!e.dates?.includes(d) && !e.status};
  row.at=row.start?instant(d,row.start):null;
  row.finish=row.end?instant(d,row.end):null;
  if(row.at!==null && !Number.isFinite(row.at))return null;
  if(row.finish!==null && (!Number.isFinite(row.finish) || row.finish<=row.at))return null;
  return row;
}
export function occurrences(records,now=Date.now()){
  const all=[],date=today(now);
  for(const e of records){
    if(e.status==='cancelled' || e.status==='paused')continue;
    const exact=new Set(e.dates || []);
    const dates=new Set(exact);
    if(e.rule){
      const stop=add(e.checked,42);
      for(let d=date>e.checked?date:e.checked;d<=stop;d=add(d,1)){
        if(expected(e.rule,d))dates.add(d);
      }
    }
    for(const d of dates){
      if(d<date || e.cancelled?.includes(d))continue;
      const row=session(e,d);
      if(!row || row.at!==null && row.at<=now)continue;
      if(row.deadline && now>=Date.parse(row.deadline))continue;
      all.push(row);
    }
  }
  return all.sort((a,b)=>a.date.localeCompare(b.date)||(a.start||'99').localeCompare(b.start||'99')||Number(b.confirmed)-Number(a.confirmed)||a.name.localeCompare(b.name,'en'));
}
export function soon(e,now,travel=30){
  const margin=e.mode==='online'?5:Math.max(5,travel);
  return e.confirmed && e.booking==='drop' && !e.tags?.includes('referral') &&
    e.at>=now+margin*60000 && e.at<=now+180*60000 && (!e.deadline || now<Date.parse(e.deadline));
}
const stamp = n => new Date(n).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z');
// A diary hold is a copy of one occurrence. A chosen duration must never
// change the public timetable or be mistaken for a published finish time.
export function calendarHold(row,minutes=60,neutral=false){
  const timed=Number.isFinite(row.at);
  const estimate=timed && !Number.isFinite(row.finish);
  const finish=estimate && minutes?row.at+minutes*60000:row.finish;
  const duration=minutes?'This is a '+minutes+' minute hold. ':'';
  const when=!timed?'Check the start time.':estimate?duration+'Check the finish time.':'';
  const check=row.confirmed?'':'Check the date with the organiser first.';
  const title=(row.confirmed?'':'Check first — ')+(neutral?'Personal appointment':row.name);
  const details=[check,when,...(neutral?[]:['Check availability. This entry does not reserve a place.',row.notes,row.join,row.contact,row.link,row.url])].filter(Boolean).join('\n');
  return {...row,finish,estimate,neutral,title,details,venue:neutral?'':row.venue};
}
export function diaryLink(hold,provider){
  if(!Number.isFinite(hold.at)||!Number.isFinite(hold.finish))return '';
  const {at,finish,title,venue,details}=hold;
  if(provider==='outlook'){
    const params=new URLSearchParams({path:'/calendar/action/compose',rru:'addevent',subject:title,
      startdt:new Date(at).toISOString(),enddt:new Date(finish).toISOString(),location:venue,body:details});
    return 'https://outlook.office.com/calendar/0/deeplink/compose?'+params;
  }
  if(provider!=='google')return '';
  const params=new URLSearchParams({action:'TEMPLATE',text:title,dates:stamp(at)+'/'+stamp(finish),
    stz:timezone,etz:timezone,location:venue,details});
  return 'https://calendar.google.com/calendar/r/eventedit?'+params;
}
const clean = s => String(s).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
function foldLine(s){
  let line='',bytes=0;
  for(const ch of s){
    const size=ch.codePointAt(0)<128?1:ch.codePointAt(0)<2048?2:ch.codePointAt(0)<65536?3:4;
    if(bytes+size>75){line+='\r\n ';bytes=1;}
    line+=ch;bytes+=size;
  }
  return line;
}
export function calendarFile(rows,now=Date.now(),feedName=''){
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Community Navigator//Whats On//EN','CALSCALE:GREGORIAN'];
  if(feedName)lines.push('X-WR-CALNAME:'+clean(feedName),'REFRESH-INTERVAL;VALUE=DURATION:PT1H','X-PUBLISHED-TTL:PT1H');
  for(const row of rows){
    // Weekly exports leave unknown finish times open.
    const e=row.title?row:calendarHold(row,0);
    const timed=Number.isFinite(e.at);
    const uid=e.neutral && !feedName?crypto.randomUUID():e.id+'-'+e.date+'@navigator.lxportal.space';
    lines.push('BEGIN:VEVENT','UID:'+uid,'DTSTAMP:'+stamp(now));
    // One revision per static publication, including multiple edits in one day.
    if(feedName)lines.push('SEQUENCE:'+Math.floor((now-Date.UTC(2020,0,1))/1000),'LAST-MODIFIED:'+stamp(now));
    lines.push(timed?'DTSTART:'+stamp(e.at):'DTSTART;VALUE=DATE:'+e.date.replaceAll('-',''));
    if(timed && e.finish>e.at)lines.push('DTEND:'+stamp(e.finish));
    lines.push('SUMMARY:'+clean(e.title),'CLASS:PRIVATE','TRANSP:'+(timed && !e.withdrawn?'OPAQUE':'TRANSPARENT'),
      'STATUS:'+(e.isCancelled?'CANCELLED':e.confirmed && timed && !e.estimate?'CONFIRMED':'TENTATIVE'));
    if(!e.neutral)lines.push('LOCATION:'+clean(e.venue),'URL:'+e.url);
    if(e.details)lines.push('DESCRIPTION:'+clean(e.details));
    lines.push('END:VEVENT');
  }
  return [...lines,'END:VCALENDAR',''].map(foldLine).join('\r\n');
}
