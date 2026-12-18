import {add,weekday,days,regular} from './dates.js';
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
export const fields={area:'Area',category:'Activity',day:'Day of the week',time:'Time of day',cost:'Cost',booking:'How to join',repeat:'How often',mode:'Where',age:'Age group',community:'Identity or community',access:'Accessibility',comfort:'First visit',referral:'Referral'};
export function matches(e,f){
  if(f.organisations?.length && !f.organisations.includes(e.brand))return false;
  const tags=e.tags||[];
  if(f.area && e.area!==f.area)return false;
  if(f.areas?.length && !f.areas.includes(e.area))return false;
  if(f.date && e.date!==f.date || f.day && weekday(e.date)!==+f.day)return false;
  if(f.time && (!e.start || f.time!==(e.start<'12:00'?'am':e.start<'17:00'?'pm':'eve')))return false;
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
  if(f.words?.length===1 && f.words[0]==='mind' && e.brand)return e.brand==='Mind';
  return !f.words || f.words.every(w=>e.text.includes(w));
}
const patterns=[
  ['walk',/\b(walks?|walking|hikes?|hiking)\b/],['art',/\b(creative|arts?|crafts?|crafting)\b/],
  ['games',/\b(gaming|board games?|games?)\b/],['books',/\b(book clubs?|writing|reading groups?)\b/],
  ['garden',/\b(gardens?|gardening|conservation)\b/],['music',/\b(singing|choirs?|music)\b/],
  ['volunteer',/\bvolunteer(s|ing)?\b/],['peer',/\bpeer support\b/],['move',/\b(sport|exercise|movement)\b/],
  ['skills',/\b(skills|employment)\b/],['social',/\b(meet(ing)? (new )?people|social|lonely|make friends)\b/],
  ['wellbeing',/\bwellbeing\b/],['food',/\b(community meals?|cooking)\b/]
];
// Parse in the browser and expose the interpretation in editable controls.
// Keep unrecognised words as literal requirements, never generate new results.
export function parse(input,date,namedLocalAreas){
  const f={}, area=namedLocalAreas(input)[0];
  let q=input.toLowerCase().replace(/[’']/g,'').replace(/[-?!.,]/g,' ').trim();
  const take=(re)=>{if(!re.test(q))return false;q=q.replace(re,' ');return true;};
  if(area){f.area=area;take(/\b(kensington( (and|&) chelsea)?|chelsea|hammersmith( (and|&) fulham)?|fulham|richmond( upon thames)?|milton keynes|mk|brent|hillingdon|harrow|barnet|surrey|ealing|camden|islington|westminster)\b/);}
  if(take(/\btomorrow\b/))f.date=add(date,1);
  else if(take(/\b(today|tonight)\b/)){f.date=date;if(/tonight/i.test(input))f.time='eve';}
  else if(take(/\bchristmas( day)?\b/)){const year=+date.slice(0,4);f.date=(year+Number(date.slice(5)>'12-25'))+'-12-25';}
  if(take(/\b(this )?weekend\b/))f.view='weekend';
  if(take(/\bthis week\b/))f.view='week';
  if(take(/\bnext week\b/))f.view='next';
  if(take(/\b(right )?now\b/))f.view='soon';
  for(const [i,d] of days.entries())if(take(new RegExp('\\b'+d.toLowerCase()+'s?\\b')))f.day=String(i+1);
  if(take(/\bmornings?\b/))f.time='am';
  if(take(/\bafternoons?\b/))f.time='pm';
  if(take(/\bevenings?\b/))f.time='eve';
  if(take(/\b(free|no cost)\b/))f.cost='free';
  if(take(/\b(paid)\b/))f.cost='paid';
  if(take(/\b(regular(ly)?|every|weekly|routine)\b/g))f.repeat='regular';
  if(take(/\b(drop *ins?|no booking|without booking)\b/))f.booking='drop';
  if(take(/\b(no referral|without a referral)\b/))f.referral='no-referral';
  if(take(/\bonline\b/))f.mode='online';
  if(take(/\bin person\b/))f.mode='local';
  if(take(/\b(anxious|nervous|start small|first time)\b/)){f.comfort='small';take(/\b(going )?(alone|on my own)\b/);}
  else if(take(/\b(alone|on my own|independently)\b/))f.comfort='alone';
  if(take(/\b(bring|with) (a |my )?(friend|carer|support worker)\b/))f.comfort='together';
  if(take(/\bbeginners?\b/))f.comfort='beginner';
  if(take(/\bwheelchair( accessible| access)?\b/))f.access='wheelchair';
  for(const [key,re] of [['autism',/\b(autism|autistic)\b/],['neurodivergent',/\bneurodiver\w*\b/],['lgbtq',/\b(lgbt\w*|queer|gay)\b\+?/],['women',/\bwomens?\b/],['men',/\bmens?\b/],['carers',/\bcarers?\b/],['mental-health',/\bmental health\b/],['bereavement',/\b(bereavement|grief)\b/]])if(take(re))f.community=key;
  for(const [key,re] of patterns)if(take(re)){f.category=key;break;}
  if(take(/\b(near me|nearby|locally)\b/))f.near=true;
  const skip=/^(i|im|id|you|we|could|please|like|want|find|show|me|would|love|to|can|where|go|is|there|are|any|an|a|the|for|of|something|do|activities|activity|event|events|things|group|groups|but|feel|about|going|in|on|at|and|or|this|local|friendly|some|my|us|join|clubs?|sessions?|classes?)$/;
  f.words=q.split(/\s+/).filter(w=>w && !skip.test(w));
  return f;
}
