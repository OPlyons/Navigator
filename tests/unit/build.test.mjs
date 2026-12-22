import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {JSDOM} from 'jsdom';
const root=path.resolve(import.meta.dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p));
test('original directory identities and branding assets are preserved during evidenced updates',()=>{
 const hashes=JSON.parse(read('tests/fixtures/asset-sha256.json'));
 const archived=['assets/CNWL_Logo.png','assets/Lived_Experience_Logo.png'];
 for(const file of archived)assert.ok(!fs.existsSync(path.join(root,'dist',file)),file+' should stay out of the website');
 for(const [file,hash] of Object.entries(hashes)){
  if(file==='assets/directory.json')continue;
  const source=archived.includes(file)?'public/':'dist/';
  assert.equal(createHash('sha256').update(read(source+file)).digest('hex'),hash,file);
 }
 const baseline=JSON.parse(read('tests/fixtures/directory-baseline.json')),directory=JSON.parse(read('dist/assets/directory.json'));
 assert.equal(createHash('sha256').update(JSON.stringify(directory.resources.slice(0,baseline.recordCount).map(r=>r.id))).digest('hex'),baseline.resourceIdsSha256);
 assert.deepEqual(directory,JSON.parse(read('data/directory.json')));
 assert.equal(JSON.parse(read('dist/build-info.json')).resources,directory.resources.length);
});
test('public pages credit independent development and route site feedback to the project',()=>{
 const pages=fs.readdirSync(path.join(root,'dist'),{recursive:true}).filter(file=>file.endsWith('.html'));
 assert.ok(pages.includes('index.html'));
 for(const page of pages){
  const {window}=new JSDOM(read('dist/'+page).toString());
  const doc=window.document;
  assert.equal(doc.querySelector('meta[name="author"]')?.content,'Oscar Patton-Lyons',page);
  assert.ok(doc.body.textContent.includes('Independently developed and funded by Oscar Patton-Lyons'),page);
  assert.equal(doc.querySelectorAll("a.shangela-link").length,1,page);
  assert.equal(doc.querySelectorAll('#thanks').length,page==='index.html'?1:0,page);
  const script=doc.querySelector('#shangela-card + script')?.getAttribute('src');
  assert.match(script,/^\/assets\/shangela-[a-f0-9]{16}\.js$/,page);
  assert.deepEqual(read('dist'+script),read('public/assets/shangela.js'),page);
  assert.equal(doc.querySelector("#shangela-card a")?.href,doc.querySelector("a.shangela-link").href,page);
  assert.ok(!doc.querySelector("#shangela-card iframe, script[src*=gofundme]"),page);
  assert.ok(!doc.querySelector('meta[name="cnwl-build"]'),page);
  if(page==='index.html'){
   assert.ok(doc.querySelector('#support > #thanks + .support-heading'));
   assert.equal(doc.querySelector('#thanks a')?.href,doc.querySelector('a.shangela-link').href);
   const contact=doc.querySelector('#contact a[href^="mailto:"]');
   assert.ok(contact);
   assert.equal(contact.getAttribute('href'),'mailto:'+contact.textContent.trim());
   assert.ok(!doc.querySelector('#contact a[href*="@nhs." i]'));
   assert.ok(doc.querySelector('#resource-suggestion-privacy a[href="#contact"]'));
   assert.ok(doc.querySelector('#contact a[href="#urgent"]'));
  }
  window.close();
 }
});
test('every area PDF is built from the current catalogue with all local listings',()=>{
 const directory=JSON.parse(read('data/directory.json')),manifest=JSON.parse(read('dist/assets/directory-pdfs.json'));
 assert.equal(manifest.catalogueSha256,createHash('sha256').update(read('data/directory.json')).digest('hex'));
 assert.deepEqual(Object.keys(manifest.files),Object.keys(directory.areaDownloads));
 assert.deepEqual(Object.keys(manifest.files).sort(),directory.directories.map(area=>area.id).sort());
 assert.deepEqual(Object.values(manifest.files).flatMap(file=>file.ids).sort(),directory.resources.map(r=>r.id).sort());
 for(const [area,filename] of Object.entries(directory.areaDownloads)){
  const entry=manifest.files[area],pdf=read('dist/assets/'+filename);
  assert.equal(entry.filename,filename);
  assert.deepEqual([...entry.ids].sort(),directory.resources.filter(r=>r.directoryId===area).map(r=>r.id).sort());
  assert.equal(entry.count,entry.ids.length);
  assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  assert.ok(pdf.includes(Buffer.from('(Oscar Patton-Lyons)')),filename+' missing PDF author');
  assert.equal(createHash('sha256').update(pdf).digest('hex'),entry.sha256);
 }
});
test('printable directory links show the size and page count of the PDF they download',()=>{
 const manifest=JSON.parse(read('dist/assets/directory-pdfs.json'));
 const document=new JSDOM(read('dist/index.html').toString()).window.document;
 const links=document.querySelectorAll('#public-area-links a[download]');
 assert.equal(links.length,Object.keys(manifest.files).length);
 for(const {filename,pages,bytes,sha256} of Object.values(manifest.files)){
  const pdf=read('dist/assets/'+filename);
  const link=document.getElementById('dl-'+filename);
  assert.equal(bytes,pdf.length,filename);
  assert.ok(pages>0,filename);
  assert.equal(link.download,filename);
  assert.equal(link.getAttribute('href'),'assets/'+filename+'?v='+sha256.slice(0,12));
  assert.equal(link.querySelector('.file-meta').textContent,
   `PDF, ${pages} ${pages===1?'page':'pages'}, ${Math.round(pdf.length/1000)} KB`,filename);
 }
});
test('added resources have unique identities, working access information and dated primary sources',()=>{
 const directory=JSON.parse(read('data/directory.json')),baseline=JSON.parse(read('tests/fixtures/directory-baseline.json'));
 const areas=new Set(directory.directories.map(d=>d.id)),ids=new Set();
 for(const r of directory.resources){assert.ok(!ids.has(r.id),'Duplicate '+r.id);ids.add(r.id);assert.ok(areas.has(r.directoryId),r.id);}
 for(const r of directory.resources){assert.match(r.lastChecked,/^\d{4}-\d{2}-\d{2}$/);assert.ok(r.nextReview>r.lastChecked,r.id);assert.equal((Date.parse(r.nextReview)-Date.parse(r.lastChecked))/86400000,28,r.id+' monthly review deadline');}
 for(const r of directory.resources.slice(baseline.recordCount)){
  for(const field of ['name','category','description','who','access','check','sourceOwner'])assert.ok(typeof r[field]==='string'&&r[field].trim(),r.id+' '+field);
  assert.ok(new URL(r.sourceUrl).protocol==='https:',r.id);assert.ok(new URL(r.url).protocol==='https:',r.id);
  assert.match(r.lastChecked,/^\d{4}-\d{2}-\d{2}$/);assert.ok(r.nextReview>r.lastChecked,r.id);
  if(r.national)assert.ok(r.directoryId==='wider-support'&&r.coverage,r.id);
 }
});
test('public build uses same-origin API, limited monitoring and restricted indexing',()=>{
 const html=read('dist/index.html').toString();assert.ok(html.includes('"endpoint":"/api/navigate"'));assert.ok(html.includes('/assets/monitoring.js'));
 assert.doesNotMatch(html,/discharge-community-navigator-dev\.oscar/);assert.ok(read('dist/_headers').toString().includes('noindex, nofollow'));assert.ok(read('dist/robots.txt').toString().includes('Disallow: /'));
 assert.deepEqual(JSON.parse(read('dist/_routes.json')),{version:1,include:['/api/*'],exclude:[]});
 assert.ok(!fs.existsSync(path.join(root,'dist/assets/monitoring.js.map')));
 assert.ok(!fs.existsSync(path.join(root,'dist/maintenance')),'Maintenance records must stay outside the public website');
});
