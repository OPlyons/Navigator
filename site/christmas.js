(() => {
 'use strict';
 const root=document.documentElement;
 const area=document.getElementById('winter-area');
 const sections=[...document.querySelectorAll('.festive-list')];
 const tiles=[...document.querySelectorAll('#choices a[href^="#"]')];
 const cards=new Map(sections.map(s=>[s,[...s.querySelectorAll('article')]]));
 const endMessage=document.getElementById('winter-ended');
 const isLondon=key=>key&&!['milton-keynes','surrey'].includes(key);
 const step=()=>root.classList.contains('low-energy')?3:6;
 let limit=step(),current,timer;
 document.getElementById('area-label').hidden=false;

 function display(){
  const now=Date.now(),key=area.value;
  const pastChristmas=now>=Date.parse('2026-12-26T00:00:00Z');
  const ended=now>=Date.parse('2027-01-10T00:00:00Z');
  endMessage.hidden=!ended;
  const target=sections.find(s=>location.hash==='#'+s.id);
  current=target||(location.hash==="#choices"&&current)||sections.find(s=>s.id===(pastChristmas?'warm':'day'));
  for(const link of tiles){
   if(link.hash==='#'+current.id)link.setAttribute('aria-current','true');
   else link.removeAttribute('aria-current');
  }
  for(const section of sections)section.hidden=section!==current;
  const local=[],shared=[];
  const times=[Date.parse('2026-12-26T00:00:00Z'),Date.parse('2027-01-10T00:00:00Z')];
  for(const card of cards.get(current)){
   const expires=Number(card.dataset.expiry);
   const areas=card.dataset.areas.split(' ').filter(Boolean);
   card.hidden=true;
   if(expires&&expires<=now)continue;
   if(expires)times.push(expires);
   if(!key||areas.includes(key))local.push(card);
   else if(!areas.length||(areas.includes('london')&&isLondon(key))||areas.includes('wider-support'))shared.push(card);
  }
  const visible=[...local,...shared];
  const grid=current.querySelector('.help-cards');
  visible.forEach((card,i)=>{grid.append(card);card.hidden=i>=limit;});
  const count=current.querySelector('.result-count');
  const button=current.querySelector('.more-help');
  const shown=Math.min(visible.length,limit),rest=visible.length-shown;
  const region=key?' for '+area.selectedOptions[0].textContent+' and wider support':'';
  let message='Showing '+shown+' of '+visible.length+region;
  if(!shown)message=key?'No current listings here. Choose All areas to see more.':'No current listings. Try another topic or the full What’s On calendar.';
  if(current.id==='day'&&pastChristmas)message='Christmas Day 2026 has passed. Choose another topic for help over winter.';
  current.querySelector('.advice').hidden=ended||(pastChristmas&&current.id==='day');
  count.textContent=message;
  button.hidden=!rest;
  button.textContent='Show '+Math.min(step(),rest)+' more';
  clearTimeout(timer);
  const next=Math.min(...times.filter(t=>t>now));
  if(Number.isFinite(next))timer=setTimeout(display,Math.min(next-now+100,2147483647));
 }
 function refresh(){limit=step();display();}
 for(const section of sections){
  section.querySelector('button').addEventListener('click',()=>{
   const first=limit;
   limit+=step();display();
   const added=current.querySelectorAll('article:not([hidden])')[first];
   if(added){added.tabIndex=-1;added.focus();added.scrollIntoView({block:'start'});}
  });
 }
 function navigate(){
  refresh();
  if(location.hash==='#'+current.id){
   current.querySelector('h2').focus({preventScroll:true});
   current.scrollIntoView({block:'start'});
  }
 }
 area.addEventListener('change',refresh);
 document.addEventListener('energychange',refresh);
 window.addEventListener('hashchange',navigate);
 window.addEventListener('pageshow',display);
 window.addEventListener('beforeprint',()=>{limit=Infinity;display();});
 window.addEventListener('afterprint',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)display();});
 navigate();
})();
