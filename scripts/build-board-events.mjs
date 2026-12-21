import fs from 'node:fs/promises';
import path from 'node:path';
import {loadEvents} from './build-whats-on.mjs';
import {occurrences} from '../site/whats-on/dates.js';

// Only reviewed public notices are eligible. Each row identifies the calendar
// event and the dates covered by that specific notice. One date means that
// session only. New submissions do not acquire links through keyword matching.
const reviewed={
  '08d8e3bc4cd34452bd613ee0abec36e5':['kensington-chelsea-wellbeing-walk-holland-park','2027-01-07','2027-01-28'],
  '13c9ea3545d646518650582e8df491cf':['camden-foodcycle-camden','2027-01-12','2027-01-26'],
  '2153a76614b64c54a39a3d8769b6b085':['surrey-ymca-priory','2027-01-08','2027-01-29'],
  '345414fc6b1a4f469d7b791f17bc2b12':['hounslow-heston-games','2027-01-07','2027-01-28'],
  '44da64e038134df9a9bc1d375b0f7738':['richmond-upon-thames-efficient-homes-ham','2027-01-23'],
  '48e219b8f46f46cda2f420f56cde0440':['islington-lso-percussion','2027-01-29'],
  '521435bfc5894156a6a71436b4e0d97d':['hillingdon-council-520-3','2027-01-06','2027-01-27'],
  '599414356265426698dc801f501b6a15':['harrow-rec-walk','2027-01-08','2027-01-29'],
  '6114bce42f2f4dbe87b06de38e8d06b5':['brent-ev-sing','2027-01-04','2027-01-25'],
  '6def535eeb4b4a1bb7137ffb1e798d0d':['hammersmith-fulham-foodcycle','2027-01-04','2027-01-25'],
  '7523dc27ac5c45e181e249189501f0de':['milton-keynes-walk-urban-city','2027-01-04','2027-01-25'],
  '7693fd4a3ed5460aaeaaf8da47cf22a6':['barnet-knit-natter','2027-01-08','2027-01-29'],
  '7bc83fe9f03340f2a438878c5f3ef792':['ealing-central-art','2027-01-06','2027-01-27'],
  '7f93adb9633b43af9a5d88a6c98b65a6':['kensington-chelsea-chess-club-brompton-library','2027-01-05','2027-01-26'],
  '854a5d28de7d42a1afec134fcfa6a602':['islington-goodgym-rose-bowl','2027-01-25'],
  '913f375f300b406caa313b71504a4431':['surrey-guildford-theatre','2026-12-23','2027-01-29'],
  '932fbc439ecd4e58b43516f2cff22587':['brent-new-horizons-meal','2026-12-22','2027-01-27'],
  'a3d496bddddc492b9ee7cd7b467b45c0':['hounslow-boston-community-walk','2027-01-29'],
  'a99bfdb2c48c4b90aea25bcd741114f4':['westminster-gallery-shonibare-bsl','2027-01-29'],
  'ba5bd5b6e5aa49cc8e8d73f4de0980d7':['hillingdon-council-470','2027-01-21','2027-01-29'],
  'c5bb4b0442f14dcfbc2eed2fb190e3c8':['harrow-lgbtq-people-meetup','2027-01-27'],
  'ca2543d652644b04b5a0d44041a5357c':['hammersmith-fulham-sands-jazz-cafe','2027-01-31'],
  'cce612166c59473c96363c83282641b9':['westminster-knitting-group-church-street-library','2027-01-09','2027-01-30'],
  'cf2f04d3b43f41e4b4126c5c9b556a41':['barnet-dollis-brook-restoration','2027-01-28'],
  'd5ba7e6d97364d7397709ff4b7ec1ffe':['milton-keynes-dopamine-lounge','2027-01-06','2027-01-27'],
  'da2081b6d0db41d2816b21bea7f11938':['richmond-upon-thames-pride-pages-january','2027-01-29'],
  'e9e42258321a4d8c8ef78014239fd59b':['camden-wellcome-amiss-loewe-relaxed','2027-01-24'],
  'f96fe8ad754e4903bb74f37286863aaf':['ealing-southall-vinyl','2027-01-08','2027-01-29'],
};

export function boardSessions(events){
  const catalogue=new Map(events.map(e=>[e.id,e])), result={};
  for(const [notice,[id,from,to=from]] of Object.entries(reviewed)){
    const event=catalogue.get(id);
    if(!event)continue;
    const sessions=[];
    // Use the calendar's London clock, exceptions and cancellation rules.
    for(const row of occurrences([event],Date.parse(from)-86400000)){
      if(row.date<from||row.date>to||row.price!==0||!Number.isFinite(row.at))continue;
      const until=row.deadline?Math.min(row.at,Date.parse(row.deadline)):row.at;
      sessions.push([row.date,row.start,row.confirmed,until]);
    }
    if(sessions.length)result[notice]={id,area:event.area,sessions};
  }
  return result;
}

export async function buildBoardEvents(out){
  const root=path.resolve(import.meta.dirname,'..');
  const template=await fs.readFile(path.join(root,'public/community/event-links.js'),'utf8');
  const marker='const reviewed={}';
  if(!template.includes(marker))throw Error('Missing corkboard calendar data marker');
  const sessions=boardSessions(await loadEvents(root));
  const module=template.replace(marker,()=>'const reviewed='+JSON.stringify(sessions));
  await fs.writeFile(path.join(out,'community/event-links.js'),module);
}
