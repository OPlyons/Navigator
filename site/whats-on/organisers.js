// Use the credited organiser. A library, council or charity may host a listing
// for a different group, so its venue, website and directory ID are unreliable.
const key = name => name.toLowerCase().trim()
  .replace(/[‘’]/g,"'").replace(/[–—]/g,'-')
  .replace(/\s*&\s*/g,' and ').replace(/\s+/g,' ');

const aliases = new Map();
function group(label,...names){
  for(const name of [label,...names]) aliases.set(key(name),label);
}

// Mind is also a common word in unrelated organisations' names. Keep this
// list explicit, including programmes that name their local Mind as co-host.
group('Mind',
  'Islington Mind','Islington Mind – Outcome',
  'Mind BLMK','Mind in Bexley','Mind in Bexley Recovery College',
  'Mind in Camden','Voice Collective, Mind in Camden',
  'Mind in Harrow','Mind in Hillingdon',
  'Richmond Borough Mind','West London Mind');
// Only documented joint credits belong to multiple filters. The first
// organiser remains the primary credit on the activity card.
const jointCredits=new Map([
  [key('Antidote at London Friend'),['Antidote','London Friend']],
  [key('Mind in Hillingdon and Hillingdon Libraries'),['Mind','Hillingdon Libraries']]
]);
group('CAAS','Centre for ADHD and Autism Support','Centre for ADHD and Autism Support (CAAS)');
group('NHS','CNWL','CNWL Recovery and Wellbeing College','CNWL Single Point of Access',
  'NHS England','Central and North West London NHS Foundation Trust');

// Local library services each have their own group. Retain the individual
// partner names in e.org for display and for searches within a group.
group('Brent Libraries','Brent Libraries, Culture and Heritage');
group('Hillingdon Libraries','Hillingdon Libraries and Generation 2 Generation');
group('Richmond Libraries','Richmond Libraries and The Reader');
group('Kensington and Chelsea Libraries','RBKC Libraries');
group('Milton Keynes Libraries','MK Libraries');
group('Brent Council','Brent Council Active Lifestyles');
group('Hillingdon Council','Hillingdon Council and Ruislip Dramatic Society');
group('Hounslow Council','Hounslow Council parks team','Hounslow Council and partners',
  'Hounslow Council and Alzheimer’s Society');

group('Boston Manor Park','Brentford Community Boathouse and Boston Manor Park');
group('Dominion Centre','Lets Go Southall and the Dominion Centre');
group('ETNA Community Centre','ETNA Community Centre (host)');
group('Guildford Museum','Guildford Museum and Friends of Guildford Museum');
group('Laurence’s Larder','Laurence’s Larder and Sufra NW London');
group('Lightbox Gallery','JG Kitchen and Lightbox Gallery');
group('London LGBTQ+ Community Centre','Sappho Events and London LGBTQ+ Community Centre');
group('QPR','QPR at Brent Hub','QPR Community Trust and Everyone Active');
group('Voluntary Action Harrow','Churches Together in North Harrow and Voluntary Action Harrow');

function primary(name,org){
  const alias=aliases.get(name);
  if(alias)return alias;
  if(/^age\s?uk\b/.test(name))return 'Age UK';
  if(/^goodgym\b/.test(name))return 'GoodGym';
  if(/^foodcycle\b/.test(name))return 'FoodCycle';
  if(/(?:^| )parkrun$/.test(name))return 'parkrun';
  if(/\bnhs (?:foundation trust|trust|talking therapies)$/.test(name))return 'NHS';
  return org;
}

export function organisersFor(e){
  const name=key(e.org);
  return jointCredits.get(name) || [primary(name,e.org)];
}

export function organiserFor(e){
  return organisersFor(e)[0];
}

export function matchesOrganisation(e,selected){
  if(!selected?.length)return true;
  const names=e.brands || (e.org?organisersFor(e):[e.brand]);
  return names.some(name=>selected.includes(name));
}
