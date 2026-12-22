import {buildBoardEvents} from './build-board-events.mjs';
import {buildNeighbourhood} from './build-neighbourhood.mjs';
import {createHash} from 'node:crypto';
import {creditPage,withCardFrame,writeCardScript} from './public-page-copy.mjs';
import {buildSupportPages} from './build-support-pages.mjs';
import {calendarNavigation,buildWhatsOn} from './build-whats-on.mjs';
import fs from 'node:fs/promises';
import {buildPracticalGuides} from './render-practical-guides.mjs';
import {buildNeurodiversity} from './build-neurodiversity.mjs';
import {buildCommunityPdf} from './build-community-pdf.mjs';
import {buildDirectoryPdfs} from './build-directory-pdfs.mjs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'dist');
const read=async p=>fs.readFile(path.join(root,p),'utf8');
const settings=JSON.parse(await read('config/site.json'));
const directory=JSON.parse(await read('data/directory.json'));
let commit=process.env.CF_PAGES_COMMIT_SHA||process.env.GITHUB_SHA||'local';
if(commit==='local'){try{commit=execFileSync('git',['rev-parse','--verify','HEAD'],{cwd:root,stdio:['ignore','pipe','ignore']}).toString().trim();}catch{}}
const release='community-navigator@'+commit;
await fs.rm(out,{recursive:true,force:true});
// Keep the original artwork in the repository without publishing Trust branding.
const legacyLogos=new Set(['CNWL_Logo.png','Lived_Experience_Logo.png']);
await fs.cp(path.join(root,'public'),out,{recursive:true,filter:src=>!legacyLogos.has(path.basename(src))});
await writeCardScript(out);
// The corkboard also sends a response header restricting embedded content.
await fs.writeFile(path.join(out,'_headers'),withCardFrame(await read('public/_headers')));
for(const file of ['community/index.html','community/privacy/index.html']){
 await fs.writeFile(path.join(out,file),creditPage(await read('public/'+file)));
}
await buildCommunityPdf({root,out});
await fs.copyFile(path.join(root,'data/directory.json'),path.join(out,'assets/directory.json'));
const pdfManifest=await buildDirectoryPdfs({root,out,directory});
const moduleSource=async p=>(await read(p)).replace(/^import .*?;\n/gm,'').replace(/\bexport /g,'');
const core='window.CNWLNavigatorCore=(()=>{\n'+await moduleSource('navigator/shared.mjs')+'\n'+await moduleSource('navigator/retrieve.mjs')+'\nreturn {RELEASE,AREAS,NEEDS,AUDIENCES,PREFERENCES,PRACTICAL_NEEDS,practicalNeeds,practicalResourceNeeds,serviceNotice,unresolvedSourceNotice,fold,petTopic,petLabels,sensitiveInput,urgentSafetyInput,localIntent,normaliseIntent,indexResource,searchDirectory};\n})();';
let template=calendarNavigation(await read('site/template.html'));
// Use each page's existing style delivery and cache version. No new requests.
const interactions=(await build({
 entryPoints:[path.join(root,'site/interactions.css')],bundle:true,write:false,
 minify:true,target:['chrome105','firefox110','safari16']
})).outputFiles[0].text;
const activityUntil=await buildWhatsOn({root,out,template,directory,interactions});
await buildBoardEvents(out);
await buildNeurodiversity({root,out,template});
function fill(tag,id,value){const re=new RegExp('(<'+tag+'\\b[^>]*\\bid="'+id+'"[^>]*>)[\\s\\S]*?(</'+tag+'>)','g');let count=0;template=template.replace(re,(_all,open,close)=>{count++;return open+value+close;});if(count!==1)throw new Error('Expected one '+id+', got '+count);}
fill('script','navigator-core',core);fill('script','navigator-ui',await read('site/navigator-ui.js'));fill('script','service-directory',await read('site/directory.js'));fill('script','needs-search-engine',await read('site/needs-search.js'));
fill('script','reading-navigation',await read('site/reading-navigation.js'));
fill('style','navigator-design',await read('site/navigator.css'));fill('style','needs-search-design',await read('site/needs-search.css'));
fill('script','public-resources',JSON.stringify({directories:directory.directories,areaDownloads:directory.areaDownloads,directoryRelease:directory.directoryRelease,activityUntil}));
fill('span','directory-coverage',directory.resources.length+' resources');
fill('button','browse-all-areas','Browse all '+directory.resources.length+' listings');
template=template.replace('</head>','<style id="support-dashboard-design">'+await read('site/support-dashboard.css')+'</style></head>');
fill('script','navigator-config',JSON.stringify({endpoint:settings.apiPath,release:'community-navigator-v18-2026-10-25'}));
const ingestOrigin=new URL(settings.sentry.dsn).origin;
template=template.replace("style-src 'unsafe-inline'","style-src 'self' 'unsafe-inline'").replace("script-src 'unsafe-inline'","script-src 'self' 'unsafe-inline'").replace(/connect-src 'self' https:\/\/discharge-community-navigator-dev[^;]+/,"connect-src 'self' "+ingestOrigin);
template=template.replace('</head>','<meta name="application-name" content="Community Navigator"><script src="/assets/monitoring.js?v='+encodeURIComponent(commit)+'"></script></head>');
template=template.replace('The site does not use a call database, built-in visitor tracking or an account sign-in.','The site does not use a call database, visitor tracking or an account sign-in. It sends technical fault reports to Sentry; search text and form entries are excluded.');
template=template.replace('The AI and hosting provider processes requests under its own data arrangements.','The AI and hosting provider processes requests under its own data arrangements. Sentry receives limited technical error information, without search text, form entries or session recordings.');
await build({entryPoints:[path.join(root,'site/monitoring.js')],outfile:path.join(out,'assets/monitoring.js'),bundle:true,minify:false,format:'iife',target:'es2022',sourcemap:false,legalComments:'inline',define:{__DTP_MONITORING_CONFIG__:JSON.stringify({...settings.sentry,release})}});
template=template.replace('</head>','<style>'+await read('site/resource-suggestions.css')+'</style></head>');
template=template.replace('</body>','<script>'+await read('site/resource-suggestions.js')+'</script></body>');
const crisis=JSON.parse(await read('config/crisis-pathways.json'));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const downloadLinks=directory.directories
  .filter(area=>Object.hasOwn(pdfManifest.files,area.id))
  .sort((a,b)=>a.name.localeCompare(b.name,'en'))
  .map(area=>{
    const {filename,pages,bytes,sha256}=pdfManifest.files[area.id];
    const asset='assets/'+encodeURIComponent(filename);
    const details='PDF, '+pages+(pages===1?' page, ':' pages, ')+Math.round(bytes/1000)+' KB';
    return `<a class="download-link" download="${esc(filename)}" href="${asset}?v=${sha256.slice(0,12)}" id="dl-${esc(filename)}" data-asset="assets/${esc(filename)}"><span>${esc(area.name)} support directory</span><span class="file-meta">${details}</span></a>`;
  });
fill('div','public-area-links',downloadLinks.join('\n'));
const crisisContent='<div class="crisis-first-steps"><section aria-labelledby="emergency-now-heading"><h2 id="emergency-now-heading">Immediate danger or serious injury</h2><a class="crisis-call" href="tel:999">Call 999</a><p>Call 999 or go to A&amp;E for immediate danger, serious injury or overdose. Do not wait for a café, an email or a search result.</p></section><section aria-labelledby="urgent-nhs-heading"><h2 id="urgent-nhs-heading">Urgent mental health support</h2><a class="crisis-call" href="tel:111">Call NHS 111</a><p>Select the mental health option, available 24/7. Use the crisis plan and usual care team when available. If unsure which route fits, call 111.</p></section></div><h2>Local places and crisis services</h2><p>'+esc(crisis.ageNote)+'</p><label class="crisis-area-select" for="crisis-borough">Jump to your borough or area</label><select id="crisis-borough"><option value="">Choose an area, or open one below</option>'+Object.entries(crisis.areas).map(([id,a])=>'<option value="'+id+'">'+esc(a.name)+'</option>').join('')+'</select><div class="crisis-boroughs">'+Object.entries(crisis.areas).map(([id,a])=>'<details class="crisis-borough-card" id="crisis-area-'+id+'"><summary>'+esc(a.name)+'</summary>'+a.routes.map(r=>'<section class="crisis-service"><h3>'+esc(r.name)+'</h3><p>'+esc(r.text)+'</p><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">Check '+esc(r.name)+' access details</a></section>').join('')+(a.notice?'<p class="crisis-limit"><a href="'+esc(a.notice.url)+'" target="_blank" rel="noopener noreferrer">'+esc(a.notice.text)+'</a></p>':'')+'</details>').join('')+'</div><p class="small-note">NHS and provider information checked '+crisis.checkedOn+'. Opening times and access can change. These routes give information; Navigator does not arrange referrals or guarantee a place.</p><details><summary>For staff and anyone supporting someone else</summary><p>'+esc(crisis.staff)+'</p></details>';
fill('div','crisis-guide-content',crisisContent);
template=template.replace('</head>','<style>'+await read('site/crisis-help.css')+'</style></head>');
template=template.replace('</body>','<script>'+await read('site/crisis-help.js')+'</script></body>');

template=await buildPracticalGuides({root,out,template});
template=await buildSupportPages({root,out,template,directory});
// The guide index and standalone guides both load practical-guides.css.
for(const sheet of ['community/board.css','assets/practical-guides.css','assets/neurodiversity.css','assets/support-pages.css']){
 await fs.appendFile(path.join(out,sheet),'\n'+interactions);
}
// A returning browser may have an old header script even on a brand new page.
// Keep the original files for old tabs, and use content-specific URLs in new HTML.
const headerAssets=['reading-navigation.js','guides.css','practical-guides.css','neurodiversity.css','support-pages.css'];
const versions=new Map();
for(const file of headerAssets){
 const content=await fs.readFile(path.join(out,'assets',file));
 const version=createHash('sha256').update(content).digest('hex').slice(0,16);
 const name=file.replace(/(\.[^.]+)$/,'-'+version+'$1');
 await fs.writeFile(path.join(out,'assets',name),content);
 versions.set('/assets/'+file,'/assets/'+name);
}
for(const route of ['whats-on','guides','neurodiversity','christmas','guides/pets']){
 const file=path.join(out,route,'index.html');
 let html=await fs.readFile(file,'utf8');
 for(const [url,versioned] of versions)html=html.replaceAll('"'+url+'"','"'+versioned+'"');
 await fs.writeFile(file,creditPage(html));
}

const homeStart=await read('site/home-start.html');
const jumps=template.match(/<nav class="mobile-jumps"[\s\S]*?<\/nav>/)?.[0];
if(!jumps)throw Error('Missing homepage shortcuts');
const wizard=(await read('site/support-wizard.html')).trimEnd();
if(!template.includes(wizard))throw Error('Missing support search');
template=template.replace(jumps,'').replace(wizard,'').replace('<div class="support-dashboard"',()=>homeStart+wizard+jumps+'<div class="support-dashboard"');
// The template includes base styles for the directory, its dialogs and printable pages.
template=template.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g,
 (_match,open,css,close)=>open+'@layer original {\n'+css+'\n}'+close);
const design=await read('site/community-design.css');
template=template.replace('</head>',()=>'<style id="community-design">'+design+'</style><style id="interactions">'+interactions+'</style></head>');
await fs.writeFile(path.join(out,'index.html'),creditPage(template));
await buildNeighbourhood({root,out,template,versions,design,interactions});
await fs.writeFile(path.join(out,'_routes.json'),JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
await fs.writeFile(path.join(out,'build-info.json'),JSON.stringify({release,commit,resources:directory.resources.length}));
console.log(JSON.stringify({release,resources:directory.resources.length,output:'dist'}));
