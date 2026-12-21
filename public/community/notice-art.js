import {cups,plant} from './art.js'

// Only the public IDs of the selected What's On cards get decorations.
// The API still decides which notices exist. No event or submission data is cached here.
const picks=new Map([
  ['08d8e3bc4cd34452bd613ee0abec36e5', 'park'],
  ['13c9ea3545d646518650582e8df491cf', 'soup'],
  ['2153a76614b64c54a39a3d8769b6b085', 'shoes'],
  ['345414fc6b1a4f469d7b791f17bc2b12', 'games'],
  ['44da64e038134df9a9bc1d375b0f7738', 'house'],
  ['48e219b8f46f46cda2f420f56cde0440', 'drum'],
  ['521435bfc5894156a6a71436b4e0d97d', 'wool'],
  ['599414356265426698dc801f501b6a15', 'bench'],
  ['6114bce42f2f4dbe87b06de38e8d06b5', 'mic'],
  ['6def535eeb4b4a1bb7137ffb1e798d0d', 'meal'],
  ['7523dc27ac5c45e181e249189501f0de', 'city'],
  ['7693fd4a3ed5460aaeaaf8da47cf22a6', 'yarn'],
  ['7bc83fe9f03340f2a438878c5f3ef792', 'palette'],
  ['7f93adb9633b43af9a5d88a6c98b65a6', 'chess'],
  ['854a5d28de7d42a1afec134fcfa6a602', 'garden'],
  ['913f375f300b406caa313b71504a4431', 'theatre'],
  ['932fbc439ecd4e58b43516f2cff22587', 'pot'],
  ['a3d496bddddc492b9ee7cd7b467b45c0', 'canal'],
  ['a99bfdb2c48c4b90aea25bcd741114f4', 'portrait'],
  ['ba5bd5b6e5aa49cc8e8d73f4de0980d7', 'plant'],
  ['c5bb4b0442f14dcfbc2eed2fb190e3c8', 'cups'],
  ['ca2543d652644b04b5a0d44041a5357c', 'jazz'],
  ['cce612166c59473c96363c83282641b9', 'skeins'],
  ['cf2f04d3b43f41e4b4126c5c9b556a41', 'fish'],
  ['d5ba7e6d97364d7397709ff4b7ec1ffe', 'laptop'],
  ['da2081b6d0db41d2816b21bea7f11938', 'books'],
  ['e9e42258321a4d8c8ef78014239fd59b', 'easel'],
  ['f96fe8ad754e4903bb74f37286863aaf', 'vinyl'],
])

// Pixel windows on a single transparent sprite. The viewBox crops each drawing
// in the browser, so moving between boards doesn't load another set of pictures.
const spots={
  soup:    [43,37,226,267,'A steaming bowl of soup with a spoon'],
  shoes:   [295,66,265,222,'A pair of blue walking shoes'],
  games:   [581,71,238,215,'A red die and blue game piece'],
  house:   [830,48,270,244,'A little house with a red roof and warm windows'],
  drum:    [1132,68,241,236,'A red drum and two drumsticks'],
  wool:    [36,329,258,241,'Green wool and knitting needles'],
  bench:   [299,325,265,236,'A wooden park bench with green leaves'],
  mic:     [590,335,220,232,'A microphone and musical notes'],
  city:    [826,350,273,209,'Colourful buildings with trees'],
  palette: [1107,341,259,227,'A paintbrush and palette'],
  chess:   [22,610,271,230,'A black knight and white pawn on a chessboard'],
  theatre: [297,606,255,228,'Red stage curtains opening on a gold star'],
  pot:     [562,607,260,235,'A green cooking pot with the lid lifting'],
  portrait:[841,584,243,256,'A landscape in a gold frame'],
  jazz:    [1111,596,263,249,'A golden saxophone and music notes'],
  skeins:  [27,881,252,229,'Two skeins of wool, one blue and one red'],
  fish:    [302,870,237,235,'A blue fish jumping from the water'],
  laptop:  [564,893,274,200,'A laptop beside a mug of coffee'],
  easel:   [853,856,233,249,'An easel with an abstract painting'],
  vinyl:   [1100,877,276,220,'A vinyl record in a blue sleeve']
}
// Unsplash photos (https://unsplash.com/license), served locally.
// Prototype set: Ollie Singleton /CQadqd1i-wQ, kai muro /QlJWx2BYeUw,
// Priscilla Du Preez /JCZ2pE-Szpw, Arpita Ghosh /ZW8ok92xd94.
// Meal: Rob Wingate /iJ9rhlY6Lo4. Yarn: Maria Kovalets /qXFxetBJcyQ.
const photos={
  park:['art/park.webp','Sunlight between two rows of park trees'],
  meal:['art/meal.webp','A bowl of pumpkin soup with bread and fresh pumpkins'],
  yarn:['art/yarn.webp','A blue knitted hat, matching wool and wooden knitting needles'],
  garden:['art/garden.webp','A gardener tending a raised bed'],
  canal:['canal.webp','A narrowboat beside a tree-lined towpath'],
  books:['art/books.webp','Colourful second-hand books on a table']
}
const lineArt={plant,cups}
const below=new Set(['shoes','house','wool','mic','palette','pot','jazz','laptop','vinyl'])

export function noticeArt(n,detail=false){
  // A real attachment always takes priority. Never turn visitor text into an asset path.
  const key=!n.hasPicture&&picks.get(n.id)
  if(!key)return null
  if(photos[key]){
    const [src,caption]=photos[key]
    const alt=detail?'Illustrative photo of '+caption[0].toLowerCase()+caption.slice(1):''
    return {photo:true,markup:`<img class="notice-photo ${detail?'detail-art':'photo'}" loading="lazy" decoding="async" src="${src}" alt="${alt}">`}
  }
  if(lineArt[key])return {markup:lineArt[key]}
  const [x,y,w,h,label]=spots[key]
  const accessibility=detail?`role="img" aria-label="${label}"`:'aria-hidden="true"'
  return {
    below:below.has(key),
    markup:`<svg class="notice-spot" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ${accessibility}><svg width="${w}" height="${h}" overflow="hidden"><image x="-${x}" y="-${y}" href="art/spots.webp" width="1402" height="1122"/></svg></svg>`
  }
}

// A small decorative crop for activity cards, using the same local artwork.
export function illustration(category,name=''){
  const drawings={walk:'shoes',art:'palette',music:'mic',learn:'laptop',move:'shoes',peer:'bench',games:'games',food:'soup',social:'bench',skills:'laptop',garden:'bench',culture:'theatre',community:'house',volunteer:'city',wellbeing:'bench'}
  const key=/swim/i.test(name)?'fish':/knit|crochet/i.test(name)?'wool':/chess/i.test(name)?'chess':/jazz/i.test(name)?'jazz':/cook/i.test(name)?'pot':/paint/i.test(name)?'easel':drawings[category]
  const [x,y,w,h]=spots[key]||spots.city
  return `<svg aria-hidden="true" overflow="hidden" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><svg width="${w}" height="${h}" overflow="hidden"><image x="-${x}" y="-${y}" href="/community/art/spots.webp" width="1402" height="1122"/></svg></svg>`
}
