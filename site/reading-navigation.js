(() => {
 'use strict';
 document.documentElement.classList.add('js');
 const $=id=>document.getElementById(id);
 const root=document.documentElement;
 // Keep this independent of larger text, colour and picture preferences.
 const energyKey='navigator-low-energy';
 const panel=$('reading-options').querySelector('.reading-controls');
 const intro=document.querySelector('#support .support-heading-actions, .events .intro .actions');
 const energy=document.createElement('button');
 energy.type='button';
 energy.className='energy-toggle';
 energy.innerHTML='<svg aria-hidden="true" viewBox="0 0 40 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="2" width="32" height="24" rx="3"/><path d="M37 10v8" stroke-width="3.5"/><path d="M6 6v16" stroke-width="3.2"/><path d="M15 10v1m10-1v1M15 20q5-7 10 0"/></svg>Low energy mode<span aria-hidden="true"></span>';
 const switches=[energy];
 panel.insertBefore(energy,panel.querySelector('p'));
 const crisis=$('crisis-help-button');
 if(crisis){
  const shortcut=energy.cloneNode(true),pair=document.createElement('div');
  shortcut.id='energy-toggle';
  pair.className='support-shortcuts';
  crisis.before(pair);
  pair.append(shortcut,crisis);
  switches.push(shortcut);
 }
 const hint=document.createElement('p');
 hint.className='energy-hint';
 hint.textContent=intro?'Three suggestions at a time. Switch off for the full view.':'Fewer choices in Find support and What’s On.';
 if(intro)intro.closest('.support-heading,.intro').after(hint);else panel.append(hint);
 function useEnergyMode(on){
  const changed=on!==root.classList.contains('low-energy');
  root.classList.toggle('low-energy',on);
  for(const toggle of switches){
   toggle.setAttribute('aria-pressed',String(on));
   toggle.querySelector('span').textContent=on?'On':'';
  }
  hint.hidden=!on;
  if(changed)document.dispatchEvent(new CustomEvent('energychange',{detail:{on}}));
 }
 function readMode(){
  try{useEnergyMode(sessionStorage.getItem(energyKey)==='on');}
  catch{useEnergyMode(root.classList.contains('low-energy'));}
 }
 readMode();
 window.addEventListener('pageshow',event=>{if(event.persisted)readMode();});
 for(const toggle of switches)toggle.addEventListener('click',()=>{
  const on=!root.classList.contains('low-energy');
  try{if(on)sessionStorage.setItem(energyKey,'on');else sessionStorage.removeItem(energyKey);}catch{}
  useEnergyMode(on);
 });
 const options=[
  ['larger-text','large','Larger text','Standard text size'],
  ['hide-pictures','no-pictures','Hide pictures','Show pictures'],
  ['reduce-colours','reduced-colours','Reduce colours','Show section colours']
 ];
 const readingKey='navigator-reading-options';
 let saved=[];
 try{saved=(sessionStorage.getItem(readingKey)||'').split(' ');}catch{}
 for(const [id,setting,offLabel,onLabel] of options){
  const button=$(id);
  function apply(on){
   root.classList.toggle(setting,on);
   button.setAttribute('aria-pressed',String(on));
   button.textContent=on?onLabel:offLabel;
  }
  apply(saved.includes(setting));
  button.addEventListener('click',()=>{
   apply(!root.classList.contains(setting));
   const enabled=options.map(option=>option[1]).filter(name=>root.classList.contains(name));
   try{
    if(enabled.length)sessionStorage.setItem(readingKey,enabled.join(' '));
    else sessionStorage.removeItem(readingKey);
   }catch{}
  });
 }
$('print-page').addEventListener('click',()=>window.print());
  const menu=$('menu-toggle'), nav=$('primary-nav');
  function closeMenu(){nav.classList.remove('opened');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open menu');}
  menu.addEventListener('click',()=>{
    if(nav.classList.contains('opened')) return closeMenu();
    nav.classList.add('opened');menu.setAttribute('aria-expanded','true');menu.setAttribute('aria-label','Close menu');
  });
  nav.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if($('reading-options').open){$('reading-options').open=false;$('reading-options').querySelector('summary').focus();return;}
    if(nav.classList.contains('opened')){closeMenu();menu.focus();}
  });
  document.addEventListener('click',e=>{
    const options=$('reading-options');
    if(options.open&&!options.contains(e.target))options.open=false;
  });
  window.addEventListener('hashchange',()=>{closeMenu();$('reading-options').open=false;});
})();
