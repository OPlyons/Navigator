// Generate a deployment config only for an explicitly identified, existing D1.
import {writeFileSync} from 'node:fs';
const id=process.env.COMMUNITY_D1_ID;
if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id??''))throw Error('Set COMMUNITY_D1_ID to the existing navigator-community-notices database UUID.');
const limits=[
 ['SEND_LIMIT','19122101',3],['REPORT_LIMIT','19122102',4],['READ_LIMIT','19122103',240]
];
const config={
 name:'navigator-community-board',
 main:'worker.mjs',
 compatibility_date:'2026-10-25',
 compatibility_flags:['nodejs_compat'],
 workers_dev:false,
 preview_urls:false,
 routes:[{pattern:'navigator.lxportal.space/api/corkboard*',zone_name:'lxportal.space'}],
 triggers:{crons:['0 * * * *']},
 observability:{enabled:false},
 ratelimits:limits.map(([name,namespace_id,limit])=>({name,namespace_id,simple:{limit,period:60}})),
 d1_databases:[{binding:'BOARD',database_name:'navigator-community-notices',database_id:id}]
};
writeFileSync(new URL('wrangler.local.json',import.meta.url),JSON.stringify(config,null,2)+'\n');
