// Navigator illustrations for the organiser picker. The adjacent label supplies
// the name. All colours follow the site's reading preferences.
const colours=['sky','peach','lilac','acid','mint','pink'];
const path=(d,colour)=>'<path d="'+d+'"'+(colour?' fill="var(--'+colour+')"':'')+'/>';
const dot=(x,y,r,colour)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="var(--'+colour+')"/>';
const tilt=(angle,art)=>'<g transform="rotate('+angle+' 24 24)">'+art+'</g>';

const drawings=new Map([
  ['Mind',
    path('M24 42C17 37 3 27 4 16C5 5 17 4 23 14C30 2 45 8 43 21C42 29 32 37 24 42Z','sky')+
    path('M6 29C13 30 26 25 23 19C20 13 13 29 27 29Q34 29 38 23')+
    path('M36 3L38 9L44 11L38 13L36 19L34 13L28 11L34 9Z','acid')],
  ['Age UK',
    path('M24 3V8M7 10L11 14M41 10L37 14M3 24H7M41 24H45')+
    dot(24,27,14,'peach')+path('M18 24V26M30 24V26M20 31Q24 35 28 31')+
    path('M4 32Q21 33 34 44H4Z','mint')+path('M44 31Q28 32 17 44H44Z','acid')],
  ['FoodCycle',
    path('M16 26L12 14C15 6 13 2 9 3C4 4 3 12 8 16L11 26','white')+
    path('M32 17Q28 6 35 4L36 11Q44 6 44 14L35 18Z','mint')+
    path('M19 29Q23 10 29 12Q37 14 37 20L25 30ZM24 18L28 20','peach')+
    path('M4 23H44Q41 39 24 39Q7 39 4 23Z','mint')+path('M16 43H32M18 29Q24 35 30 29')],
  ['GoodGym',tilt(8,
    path('M3 18H9M5 25H9M3 32H7')+
    path('M12 32L14 16Q18 22 25 14L34 23Q44 23 45 32Z','pink')+
    path('M11 32H45Q45 38 38 38H11Z','white')+path('M31 20L28 23M35 23L32 26')+
    path('M18 4L9 17H15L12 26L26 12H19L24 4Z','acid'))],
  ['parkrun',
    dot(34,12,7,'peach')+path('M15 4L5 19H10L3 30H27L20 19H25Z','mint')+
    path('M15 24V36M4 38Q23 32 44 37M34 36V21')+
    path('M34 21L45 26L34 31Z','acid')+path('M23 35Q30 39 15 44H30Q38 40 29 35','white')],
  ['CAAS',
    path('M19 4C21 17 24 20 36 23C24 25 21 29 19 43C16 29 14 26 3 23C14 20 17 16 19 4Z','lilac')+
    path('M36 3L38 10L45 12L38 14L36 21L34 14L27 12L34 10Z','acid')+dot(36,36,5,'pink')],
  ['Claremont Project',tilt(-8,
    path('M15 34V18M39 29V13')+
    path('M15 10L39 5V13L15 18Z','lilac')+dot(10,34,6,'peach')+dot(33,29,6,'pink')+
    path('M4 14L8 18M3 24H7M23 39L25 43M31 39L34 42'))],
  ['Mary Frances Trust',
    path('M15 17H43V39H37V45L28 39H15Z','peach')+
    path('M4 5H34V28H18L10 35V28H4Z','lilac')+
    path('M19 23C4 13 15 8 19 14C24 8 34 13 19 23Z','pink')],
  ['The Parks Trust',
    path('M12 31C2 31 1 17 10 15C9 4 23 0 29 9C37 5 44 14 40 20C49 29 37 37 26 33Z','mint')+
    path('M22 14V42M14 19L22 27L33 16M8 43Q20 39 39 43')+dot(35,32,6,'acid')],
  ['Better',tilt(-15,
    path('M6 15H12V34H6ZM36 15H42V34H36Z','sky')+
    path('M12 10H19V39H12ZM29 10H36V39H29Z','acid')+
    path('M19 22H29V27H19Z','white')+path('M24 10V5M24 39V44'))],
  ['YMCA East Surrey',
    path('M13 34V4M13 5L39 11L13 19Z','pink')+
    path('M3 34Q14 23 26 31L42 44H3Z','mint')+path('M12 44Q30 24 45 24V44Z','sky')+
    path('M29 44Q28 38 37 34Q42 31 36 29')],
  ['The Royal Parks',
    path('M24 44V29M24 34Q7 35 6 16Q21 17 24 34ZM24 37Q26 21 43 20Q42 35 24 37Z','mint')+
    path('M24 28C15 22 15 12 24 3C33 12 33 22 24 28Z','peach')],
  ['Sands End Arts & Community Centre',tilt(-12,
    path('M4 21L24 5L44 21H40V42H8V21Z','pink')+
    path('M15 42V29Q15 20 24 20T33 29V42Z','peach')+path('M21 42V30Q24 24 27 30V42Z','sky'))],
  ['The Conservation Volunteers',
    path('M23 43V18M23 35Q4 35 4 15Q23 15 23 35ZM23 26Q23 5 43 5Q43 26 23 26Z','mint')+
    path('M11 44Q23 34 36 44Z','peach')],
  ['London LGBTQ+ Community Centre',
    path('M4 32A20 20 0 0 1 44 32H34L26 41V32Z','pink')+
    path('M11 32A13 13 0 0 1 37 32Z','peach')+path('M18 32A6 6 0 0 1 30 32Z','sky')]
]);

function book(colour){
  return path('M3 12L24 18L45 12V39L24 44L3 39Z',colour)+
    path('M6 7Q16 6 24 12Q31 6 42 7V34Q32 33 24 39Q16 33 6 34Z','white')+
    path('M24 12V39M11 16L18 18M11 23L18 25')+
    path('M30 9L37 7V25L33 21L30 25Z',colour);
}
function shelf(colour){
  return path('M5 7H15V39H5ZM24 12L33 9L43 36L34 39Z',colour)+
    path('M15 13H24V39H15Z','white')+path('M5 15H15M15 32H24M27 19L35 16M3 41H45');
}
function stack(colour){
  return path('M39 19H10A5 5 0 0 1 10 9H39Q34 14 39 19ZM37 39H9A5 5 0 0 1 9 29H37Q32 34 37 39Z',colour)+
    path('M12 19H39A5 5 0 0 1 39 29H12Q17 24 12 19Z','white')+
    path('M22 24H29V36L25 33L22 36Z','peach');
}
const libraryArt=new Map([
  ['Harrow Libraries',shelf],['Ealing Libraries',shelf],['Milton Keynes Libraries',shelf],
  ['The Reader',stack],['Islington Libraries',stack],['Guildhall Library',stack]
]);
function gallery(colour){
  return tilt(-6,path('M6 7H42V41H6Z',colour)+path('M12 13H36V35H12Z','white')+
    dot(29,20,3,'peach')+path('M12 35V29L19 22L30 35ZM28 35L36 28V35Z','mint'));
}
function monogram(name,colour){
  // Only Unicode letters and digits from the name can reach the text node.
  const words=name.toUpperCase().match(/[\p{L}\p{N}]+/gu)||[];
  if(words.length>1 && words[0]==='THE')words.shift();
  const letters=words.slice(0,2).map(word=>[...word][0]).join('')||'•';
  return tilt(-5,path('M7 7H44V44H7Z','ink')+path('M4 4H41V41H4Z',colour)+
    '<text x="22.5" y="30" text-anchor="middle" font-family="var(--display)" '+
    'font-size="'+(words.length>1?19:23)+'" letter-spacing="-1" fill="var(--ink)" stroke="none" '+
    (words.length>1 && /[MW]/.test(letters)?'textLength="28" lengthAdjust="spacingAndGlyphs"':'')+'>'+letters+'</text>');
}

export function motif(name){
  let art=drawings.get(name);
  if(!art){
    let hash=0;
    for(const c of name)hash=(hash*31+c.codePointAt(0))>>>0;
    const colour=colours[hash%colours.length];
    if(libraryArt.has(name))art=libraryArt.get(name)(colour);
    else if(/\b(?:libraries|library)$/i.test(name) && !name.includes(' at '))art=book(colour);
    else if(/\b(?:gallery|museum)\b/i.test(name)||name==='V&A South Kensington')art=gallery(colour);
    else art=monogram(name,colour);
  }
  return '<svg class="org-mark" aria-hidden="true" focusable="false" width="32" height="32" viewBox="0 0 48 48" '+
    'fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+art+'</svg>';
}
