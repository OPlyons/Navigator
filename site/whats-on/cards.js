import {dateText,frequency,calendarFile} from './dates.js';
import {motif} from './motifs.js';
import {categories,choices} from './search.js';

export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const art={
 walk:['mint','M4 21l5-7 3 1 3 6m-4-10 2-5 6 5M5 12l3-5 5-1m1-4h1'],
 social:['lilac','M2 4h15v11H9l-5 4v-4H2zM18 9h4v12l-4-3h-6M6 9h1m3 0h1'],
 peer:['pink','M2 20v-2a6 6 0 0 1 12 0v2M8 4a3 3 0 1 0 .1 0M16 5a3 3 0 1 1 0 6m1 3q5 0 5 6'],
 art:['peach','M4 17 17 4l3 3L7 20l-5 2ZM14 7l3 3M4 17l3 3m6-1q2-6 5-3t3-3'],
 music:['lilac','M8 18V6l13-3v13M8 9l13-3M8 18a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0m13-2a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0'],
 games:['sky','M3 3h18v18H3zM7 7h1m4 5h1m3 5h1m0-10h-1M8 17H7'],
 garden:['mint','M20 3Q1 3 6 17q15 4 14-14ZM3 21l12-12m-5 5v-4m2 2h4'],
 move:['acid','M2 10v4m4-8v12M6 12h12m0-6v12m4-8v4M12 3v3'],
 food:['peach','M3 11h18q-1 10-9 10T3 11Zm3 10h12M8 8q-3-2 0-5m5 5q-3-2 0-5m5 5q-3-2 0-5'],
 books:['pink','M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14'],
 volunteer:['mint','M12 20 3 11C0 4 9 1 12 7c3-6 12-3 9 4ZM7 12h3l1-2 2 4 1-2h3'],
 learn:['sky','M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v8'],
 skills:['peach','M2 7h20v13H2zM8 7V4h8v3M2 12q10 4 20 0M12 13v3'],
 wellbeing:['acid','M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'],
 culture:['pink','M2 8l10-5 10 5H2Zm3 3v7m5-7v7m4-7v7m5-7v7M2 21h20'],
 community:['lilac','M2 11l10-9 10 9-2 1v9H4v-9Zm7 10v-7h6v7']
};
export function badge(category){
  const [colour,d]=art[category];
  return '<span class="badge '+colour+'"><svg aria-hidden="true" viewBox="0 0 24 24" class="line-icon"><path d="'+d+'"/></svg>'+esc(categories[category])+'</span>';
}
const outside=(url,text)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(text)+' <span aria-hidden="true">↗</span></a>';
export function permalink(e){return '#event/'+e.id+'/'+e.date;}
export function download(rows,name){
  if(!rows.length)return;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([calendarFile(rows)],{type:'text/calendar;charset=utf-8'}));
  link.download=name+'.ics';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function diaryButton(e){
  const label=esc(e.name+' on '+dateText(e.date)+' '+timeLabel(e));
  return `<button class="diary" data-export="${e.key}" aria-haspopup="dialog" aria-label="Add to calendar, ${label}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18m-9 2v7m-3.5-3.5h7"/></svg> Add to calendar</button>`;
}
const pair=(key,value)=>value?'<dt>'+key+'</dt><dd>'+esc(value)+'</dd>':'';
export const timeLabel=e=>e.start?e.start+(e.end?'–'+e.end:''):'Check time';
function dateBlock(date){
  const [weekday,number,month]=dateText(date).split(' ');
  return `<time class="date-block" datetime="${date}"><span class="visually-hidden">${dateText(date)}</span><span aria-hidden="true">${weekday.slice(0,3)}</span><b aria-hidden="true">${number}</b><span aria-hidden="true">${month.slice(0,3)}</span></time>`;
}

export function weeklyPick(e,colour,areas){
  const [weekday,number,month]=dateText(e.date).split(' ');
  const place=e.mode==='online'?'Online':areas[e.area];
  const art=window.NavLocal?.illustration?.(e.category,e.name)||'';
  return `<a class="week-pick ${colour}" href="${permalink(e)}">
    ${art?'<span class="pick-art">'+art+'</span>':''}
    <span><small>${weekday.slice(0,3)} ${number} ${month.slice(0,3)} · ${esc(e.start||'Check time')}${e.confirmed?'':' · Check first'}</small>
      <strong>${esc(e.name)}</strong><small>${esc(place)}</small></span></a>`;
}

export function card(e,{areas,saved,open,other,clash}){
  const cost=e.price===0?'Free':e.price!=null?'£'+Number(e.price).toLocaleString('en-GB',{minimumFractionDigits:e.price%1?2:0}):e.cost||'Check cost';
  const shortCost=cost.length>30?'See cost details':cost;
  const booking=choices.booking[e.booking]||'Check how to join';
  const where=e.mode==='online'?'Online':(e.area==='wider-support'?'Wider London':areas[e.area])+(e.mode==='hybrid'?' or online':'');
  const when=dateText(e.date);
  const tags=(e.tags||[]).map(t=>Object.values(choices).map(set=>set[t]).find(Boolean)).filter(Boolean);
  const label=esc(e.name+' on '+when+' '+timeLabel(e));
  const comfort=['beginner','alone','observe','together','quiet','wheelchair'].filter(t=>e.tags?.includes(t))
    .slice(0,2).map(t=>'<span class="badge lilac">'+esc(choices.comfort[t]||choices.access[t])+'</span>').join('');
  const source=outside(e.url,'Organiser or listing')+(e.link?' '+outside(e.link,'Joining information'):'');
  const directions=e.mode==='online'?'':outside('https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(e.venue),'Directions');
  const tip=e.confirmed?'Published date':'Check first';
  return `<article class="card" data-key="${e.key}" aria-labelledby="title-${e.key}">
    ${dateBlock(e.date)}
    <div class="about">
      <div class="when"><strong><svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg> ${timeLabel(e)}</strong><span class="state ${e.confirmed?'exact':''}">${tip}</span></div>
      <h3 id="title-${e.key}">${open?esc(e.name):'<a href="'+permalink(e)+'">'+esc(e.name)+'</a>'}</h3>
      <p class="venue"><svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>${esc(e.venue)}</p>
      <div class="labels">${badge(e.category)}<span>${esc(where)}</span>
        <button class="org-credit plain" data-by-org="${esc(e.brand)}">${motif(e.brand)}${esc(e.org)}<span class="visually-hidden"> · Filter by ${esc(e.brand)}</span></button>
      </div>
      <p class="meta"><span class="badge ${e.price===0?'mint':'peach'}">${esc(shortCost)}</span> · <span class="badge sky">${booking}</span></p>
      ${comfort?'<div class="comfort">'+comfort+'</div>':''}
      ${clash?'<p class="clash">This overlaps another activity in your plan.</p>':''}
      ${e.who?'<p class="who">'+esc(e.who)+'</p>':''}
      <details ${open?'open':''}><summary aria-label="Details and how to join for ${label}">Details and how to join</summary>
        <p>${esc(e.description)}</p>
        ${e.expect?'<h4>What to expect</h4><p>'+esc(e.expect)+'</p>':''}
        <dl>${pair('Organiser',e.org)}${pair('When',when+' · '+timeLabel(e)+(e.start&&!e.end?' · Check finish time':''))}
        ${pair('How often',frequency(e))}${pair('Where',e.venue)}${pair('Cost',e.price!=null && e.cost?cost+' · '+e.cost:cost)}
        ${pair('Joining',e.join||booking)}${pair('Booking closes',e.deadline?new Date(e.deadline).toLocaleString('en-GB',{timeZone:'Europe/London'}):'')}
        ${pair('Access',e.access||'Ask the organiser about access before you go.')}${pair('More details',tags.join(' · '))}
        ${pair('Contact',e.contact)}${pair('Before you go',e.notes)}${pair('Source checked',dateText(e.checked))}
        </dl>
        ${e.status==='check'?'<p><strong>Check first.</strong> Confirm the date and time with the organiser before you go.</p>':!e.confirmed?'<p><strong>Check first.</strong> This date follows the usual timetable. The organiser hasn’t confirmed this individual session.</p>':''}
        <div class="links">${source} ${directions}
          ${e.service?'<a href="/#service/'+encodeURIComponent(e.service.id)+'">Directory listing · '+esc(e.service.name)+'</a>':''}
        </div>
        ${other.length?'<details class="routine"><summary>More dates · build a routine</summary>'+other.map(r=>'<div class="routine-row"><span>'+esc(dateText(r.date))+' · '+timeLabel(r)+' · '+(r.confirmed?'Published':'Check first')+'</span><div class="date-actions">'+diaryButton(r)+'<button data-save="'+r.key+'" aria-pressed="'+saved.has(r.key)+'" aria-label="'+(saved.has(r.key)?'Saved ✓':'Save')+' '+esc(r.name+' '+dateText(r.date))+'">'+(saved.has(r.key)?'Saved ✓':'Save')+'</button></div></div>').join('')+'</details>':''}
        <div class="links tools">${open?'<a href="'+permalink(e)+'">Link to this date</a>':''}
          <button class="plain" data-copy="${e.key}">Copy link</button>
          ${e.mode==='online'?'':'<button class="plain" data-copy-address="'+e.key+'">Copy address</button>'}
          <button class="plain" data-correct="${e.key}">Report a change</button>
        </div>
      </details>
      <div class="print-only">${esc([frequency(e),shortCost!==cost?cost:null,e.join,e.contact,e.url].filter(Boolean).join(' · '))}</div>
    </div>
    <div class="date-actions">
    <button class="save" data-save="${e.key}" aria-pressed="${saved.has(e.key)}" aria-label="${saved.has(e.key)?'Saved ✓':'+ Save'} ${label}">${saved.has(e.key)?'Saved ✓':'+ Save'}</button>
    ${diaryButton(e)}
    </div>
  </article>`;
}
