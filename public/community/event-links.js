// scripts/build-board-events.mjs fills this from the current What’s On catalogue.
// Unmatched notices still work without any date or calendar link.
const reviewed={}
const format=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})

export function noticeEvent(n,now=Date.now()){
  const event=reviewed[n.id]
  if(!event||event.area!==n.area||n.expiresAt<=now||n.publishedAt>now)return null
  for(const [date,start,confirmed,until] of event.sessions){
    if(until<=now)continue
    const when=format.format(Date.parse(date))+' · '+start+(confirmed?'':' · Check first')
    return {date,when,href:'/whats-on/#event/'+event.id+'/'+date,until}
  }
  return null
}
