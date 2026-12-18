import {add,weekday,days,regular} from './dates.js';
import {matchesOrganisation} from './organisers.js';
export const categories={
  walk:'Walking & outdoors',social:'Meeting people',peer:'Peer support',art:'Arts & crafts',
  music:'Music & singing',games:'Games',garden:'Gardening & nature',move:'Sport & movement',
  food:'Food & cooking',books:'Books & writing',volunteer:'Volunteering',learn:'Learning',
  skills:'Work & skills',wellbeing:'Wellbeing',culture:'Culture & faith',community:'Community events'
};
export const choices={
  category:categories,
  day:Object.fromEntries(days.map((d,i)=>[i+1,d])),
  time:{am:'Morning',pm:'Afternoon',eve:'Evening'},
  duration:{30:'Up to 30 minutes',60:'Up to 1 hour',90:'Up to 1 hour 30 minutes',120:'Up to 2 hours'},
  cost:{free:'Free',paid:'Paid',known:'Price listed'},
  booking:{drop:'Drop in',book:'Book first'},
  repeat:{once:'One-off',regular:'Regular or series'},
  mode:{local:'In person',online:'Online',hybrid:'Hybrid'},
  age:{children:'Children',family:'Families',young:'Young people',adults:'Adults',older:'Older people'},
  community:{lgbtq:'LGBTQ+',men:'Men',women:'Women',carers:'Carers',ethnicity:'Cultural communities',faith:'Faith',recovery:'Addiction recovery',bereavement:'Bereavement',disability:'Disabled people',neurodivergent:'Neurodivergent people',autism:'Autism', 'mental-health':'Mental health'},
  access:{wheelchair:'Wheelchair access',hearing:'Hearing support',quiet:'Quiet or sensory provision',info:'Access details available'},
  comfort:{small:'Start small',beginner:'Beginners welcome',observe:'Can just watch',alone:'Can go on my own',together:'Can bring someone'},
  referral:{'no-referral':'No referral needed',referral:'Referral needed'}
};
export const fields={area:'Area',category:'Activity',day:'Day of the week',time:'Time of day',duration:'Duration',cost:'Cost',booking:'How to join',repeat:'How often',mode:'Where',age:'Age group',community:'Identity or community',access:'Accessibility',comfort:'First visit',referral:'Referral'};
export function matches(e,f){
  if(!matchesOrganisation(e,f.organisations))return false;
  const tags=e.tags||[];
  if(f.area && e.area!==f.area)return false;
  if(f.areas?.length && !f.areas.includes(e.area))return false;
  if(f.date && e.date!==f.date || f.day && weekday(e.date)!==+f.day)return false;
  if(f.time && (!e.start || f.time!==(e.start<'12:00'?'am':e.start<'17:00'?'pm':'eve')))return false;
  if(f.duration && !(Number.isFinite(e.at) && Number.isFinite(e.finish) && e.finish>e.at && e.finish-e.at<=Number(f.duration)*60000))return false;
  if(f.cost==='free' && e.price!==0 || f.cost==='paid' && !(e.price>0) || f.cost==='known' && e.price===undefined)return false;
  if(f.max!=='' && f.max!=null && !(e.price<=Number(f.max)))return false;
  if(f.min!=='' && f.min!=null && !(e.price>=Number(f.min)))return false;
  if(f.booking && f.booking!==e.booking || f.repeat && regular(e)!==(f.repeat==='regular'))return false;
  if(f.mode && e.mode!=='hybrid' && f.mode!==(e.mode||'local'))return false;
  if(f.category && e.category!==f.category || f.confirmed && !e.confirmed)return false;
  for(const field of ['age','community','referral','access','comfort']){
    const v=f[field];if(!v)continue;
    if(v==='info'){if(!e.access)return false;}
    else if(v==='small'){
      if(e.booking!=='drop' && !tags.some(t=>['beginner','observe','alone'].includes(t)))return false;
    }else if(!tags.includes(v) && !(v==='neurodivergent' && tags.includes('autism')))return false;
  }
  if(f.words?.length===1 && f.words[0]==='mind' && e.brand)return matchesOrganisation(e,['Mind']);
  // Keep ordinary searches for groups called a meetup, but allow an
  // exact source search as well, without treating Meetup as the host.
  return !f.words || f.words.every(w=>{
    if(w==='meetup.com'||w==='meetup'){
      const direct=/^https:\/\/(?:www\.)?meetup\.com\//i.test(e.url);
      if(direct||w==='meetup.com')return direct;
    }
    return e.text.includes(w);
  });
}
const patterns=[
  ['walk',/\b(walks?|walking|hikes?|hiking)\b/],['art',/\b(creative|arts?|crafts?|crafting)\b/],
  ['games',/\b(gaming|board games?|games?)\b/],['books',/\b(book clubs?|writing|reading groups?)\b/],
  ['garden',/\b(gardens?|gardening|conservation)\b/],['music',/\b(singing|choirs?|music)\b/],
  ['volunteer',/\bvolunteer(s|ing)?\b/],['peer',/\bpeer support\b/],['move',/\b(sport|exercise|movement)\b/],
  ['skills',/\b(skills|employment)\b/],['social',/\b(meet(ing)? (new )?people|social|lonely|make friends)\b/],
  ['wellbeing',/\bwellbeing\b/],['food',/\b(community meals?|cooking)\b/]
];
// Only accept a duration if the same limit can be displayed in the menu.
const durationPatterns=[
  ['90',/\b(?:90 ?min(?:ute)?s?|(?:1|one) hour (?:and )?(?:30 minutes|a half)|an hour and a half)\b/],
  ['30',/\b(?:30 ?min(?:ute)?s?|half (?:an )?hour)\b/],
  ['60',/\b(?:60 ?min(?:ute)?s?|(?:an|1|one) ?h(?:ou)?rs?)\b/],
  ['120',/\b(?:120 ?min(?:ute)?s?|(?:2|two) ?h(?:ou)?rs?)\b/]
].map(([limit,re])=>[limit,new RegExp('(?:\\b(?:up to|at most|no more than) '+re.source+'|'+re.source+' (?:or less|or shorter|maximum|max)\\b)')]);

// Parse in the browser and expose the interpretation in editable controls.
// Keep unrecognised words as literal requirements, never generate new results.
export function parse(input,date,namedLocalAreas){
  const f={}, areas=namedLocalAreas(input);
  let q=input.toLowerCase().replace(/[’']/g,'').replace(/[-?!,]|\.(?!\d|com\b)/g,' ').replace(/\s+/g,' ').trim();
  const take=(re)=>{if(!re.test(q))return false;q=q.replace(re,' ');return true;};
  if(areas.length){
    if(areas.length===1)f.area=areas[0];
    else f.areas=areas;
    take(/\b(kensington( (and|&) chelsea)?|chelsea|k *& *c|hammersmith( (and|&) fulham)?|fulham|h *& *f|richmond( upon thames)?|milton keynes|mk|brent|hillingdon|harrow|barnet|surrey|ealing|camden|islington|westminster)\b/g);
  }
  if(take(/\btomorrow\b/))f.date=add(date,1);
  else if(take(/\b(today|tonight)\b/)){f.date=date;if(/tonight/i.test(input))f.time='eve';}
  else if(/\bchristmas\b/.test(q)){
    const mmdd=take(/\bchristmas eve\b/)?'12-24':'12-25';
    take(/\bchristmas( day)?\b/);
    f.date=(Number(date.slice(0,4))+Number(date.slice(5)>mmdd))+'-'+mmdd;
  }
  if(take(/\bnext weekend\b/))f.view='nextWeekend';
  else if(take(/\b(this )?weekend\b/))f.view='weekend';
  if(take(/\bthis week\b/))f.view='week';
  if(take(/\bnext week\b/))f.view='next';
  if(take(/\b(right )?now\b/))f.view='soon';
  for(const [i,d] of days.entries()){
    const name=d.toLowerCase();
    const relative=q.match(new RegExp('\\b(this|next) '+name+'\\b'));
    if(relative && !f.date && !f.view){
      const ahead=(i+1-weekday(date)+7)%7;
      f.date=add(date,!ahead && relative[1]==='next'?7:ahead);
      q=q.replace(relative[0],' ');
    }else if(take(new RegExp('\\b'+name+'s?\\b')))f.day=String(i+1);
  }
  if(take(/\bmornings?\b/))f.time='am';
  if(take(/\bafternoons?\b/))f.time='pm';
  if(take(/\bevenings?\b/))f.time='eve';
  for(const [limit,re] of durationPatterns)if(take(re)){f.duration=limit;break;}
  // The price control is inclusive and works in whole pennies.
  const budget=q.match(/\b(up to|at most|no more than|under|less than) £ *(\d+(?:\.\d{1,2})?)\b|£ *(\d+(?:\.\d{1,2})?) (?:or less|or cheaper|max|maximum)\b/);
  if(budget){
    const strict=budget[1]==='under' || budget[1]==='less than';
    const pennies=Math.round(Number(budget[2]||budget[3])*100)-Number(strict);
    if(Number.isSafeInteger(pennies) && pennies>=0){f.max=String(pennies/100);q=q.replace(budget[0],' ');}
  }
  if(take(/\b(free|no cost)\b/))f.cost='free';
  if(take(/\b(paid)\b/))f.cost='paid';
  if(take(/\b(regular(ly)?|every|weekly|routine)\b/g))f.repeat='regular';
  if(take(/\bone off\b/))f.repeat='once';
  if(take(/\b(drop *ins?|no booking( needed|required)?|without booking)\b/))f.booking='drop';
  else if(take(/\b(book first|booking (needed|required))\b/))f.booking='book';
  if(take(/\b(no referral( needed|required)?|without a referral)\b/))f.referral='no-referral';
  else if(take(/\breferral (needed|required)\b/))f.referral='referral';
  if(take(/\bhybrid\b/))f.mode='hybrid';
  else if(take(/\bonline( only)?\b/))f.mode='online';
  else if(take(/\bin person( only)?\b/))f.mode='local';
  if(take(/\b(family friendly|for families|families)\b/))f.age='family';
  else if(take(/\b(older people|older adults|seniors)\b/))f.age='older';
  else if(take(/\byoung people\b/))f.age='young';
  else if(take(/\b(children|kids)\b/))f.age='children';
  else if(take(/\badults\b/))f.age='adults';
  if(take(/\b(anxious|nervous|start small|first time)\b/)){f.comfort='small';take(/\b(going )?(alone|on my own)\b/);}
  else if(take(/\b(alone|on my own|independently)\b/))f.comfort='alone';
  if(take(/\b(bring|with) (a |my )?(friend|carer|support worker|someone)\b/))f.comfort='together';
  if(take(/\b(just watch|just observe|can observe)\b/))f.comfort='observe';
  if(take(/\bbeginners?( welcome)?\b/))f.comfort='beginner';
  if(take(/\bwheelchair( accessible| access)?\b/))f.access='wheelchair';
  else if(take(/\b(hearing support|hearing loops?)\b/))f.access='hearing';
  else if(take(/\b(quiet or sensory provision|quiet( space| room)?|sensory( friendly| provision)?)\b/))f.access='quiet';
  else if(take(/\b(access details( available)?|accessibility( information)?|accessible)\b/))f.access='info';
  for(const [key,re] of [['autism',/\b(autism|autistic)\b/],['neurodivergent',/\bneurodiver\w*\b/],['lgbtq',/\b(lgbt\w*|queer|gay)\b\+?/],['women',/\bwomens?\b/],['men',/\bmens?\b/],['carers',/\bcarers?\b/],['mental-health',/\bmental health\b/],['bereavement',/\b(bereavement|grief)\b/]])if(take(re))f.community=key;
  for(const [key,re] of patterns)if(take(re)){f.category=key;break;}
  if(take(/\b(near me|nearby|locally)\b/))f.near=true;
  const skip=/^(i|im|id|you|we|could|please|like|want|find|show|me|would|love|to|can|where|go|is|there|are|any|an|a|the|for|of|something|do|activities|activity|event|events|things|group|groups|but|feel|about|going|in|on|at|and|or|this|local|friendly|some|my|us|join|attend|clubs?|sessions?|classes?)$/;
  f.words=q.split(/\s+/).filter(w=>w && !skip.test(w));
  return f;
}
