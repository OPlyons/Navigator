import {test,expect} from '@playwright/test';
import PDFDocument from 'pdfkit';

function leaflet(pages=1,options={}){
 return new Promise((resolve,reject)=>{
  const doc=new PDFDocument({size:'A4',...options,info:{Author:'Private metadata'}});
  const pieces=[];
  doc.on('data',b=>pieces.push(b)).on('error',reject).on('end',()=>resolve(Buffer.concat(pieces).toString('base64')));
  doc.font('Helvetica').fontSize(26).text('Community book swap',60,120,{link:'https://not-a-real-resource.invalid/example'});
  for(let i=1;i<pages;i++)doc.addPage();
  doc.end();
 });
}

test('leaflet conversion is local, single-page, and preserves visible text as pixels only',async({page})=>{
 const unexpected=[];
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.hostname==='not-a-real-resource.invalid'||request.method()!=='GET'){
   unexpected.push(request.method()+' '+url.hostname);
   return route.abort();
  }
  return route.continue();
 });
 await page.goto('/community/');
 const result=await page.evaluate(async([one,two,protectedDoc])=>{
  const {preparePicture,drawPicture}=await import('/community/pictures.js');
  const file=src=>new File([Uint8Array.from(atob(src),x=>x.charCodeAt(0))],'name.pdf',{type:'application/pdf'});
  const output=await preparePicture(file(one));
  const canvas=drawPicture(document.createElement('canvas'),output);
  const {data}=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
  let dark=0;
  for(let p=0;p<data.length;p+=4)if(data[p]<100)dark++;
  let multiple='',locked='';
  try{await preparePicture(file(two));}catch(err){multiple=err.message;}
  try{await preparePicture(file(protectedDoc));}catch(err){locked=err.message;}
  const raw=atob(output.pixels);
  return {keys:Object.keys(output).sort(),length:raw.length,metadata:raw.includes('Private metadata'),width:canvas.width,height:canvas.height,dark,multiple,locked};
 },[await leaflet(),await leaflet(2),await leaflet(1,{userPassword:'synthetic-example'})]);
 expect(result.keys).toEqual(['height','pixels','width']);
 expect(result.width).toBeLessThanOrEqual(1100);
 expect(result.height).toBeLessThanOrEqual(1250);
 expect(result.width*result.height).toBeLessThanOrEqual(700000);
 expect(result.length).toBe(result.width*result.height*2);
 expect(result.metadata).toBe(false);
 expect(result.dark).toBeGreaterThan(100);
 expect(result.multiple).toContain('one page');
 expect(result.locked).toContain('unprotected');
 expect(unexpected).toEqual([]);
});

test('opaque RGB565 rendering and rejection of invalid file and pixel input',async({page})=>{
 await page.goto('/community/');
 const results=await page.evaluate(async()=>{
  const {preparePicture,drawPicture}=await import('/community/pictures.js');
  const src=document.createElement('canvas');src.width=8;src.height=4;
  const ctx=src.getContext('2d');ctx.fillStyle='#f00';ctx.fillRect(0,0,4,4);
  const pictures=[];
  for(const ext of ['png','jpeg','webp']){
   const type='image/'+ext,blob=await new Promise(resolve=>src.toBlob(resolve,type));
   const picture=await preparePicture(new File([blob],'file.'+ext,{type}));
   const canvas=drawPicture(document.createElement('canvas'),picture);
   const raster=canvas.getContext('2d').getImageData(0,0,8,4).data;
   pictures.push({width:picture.width,height:picture.height,first:Array.from(raster.slice(0,4)),last:Array.from(raster.slice(-4)),bytes:atob(picture.pixels).length});
  }
  const failures=[];
  for(const f of [
   new File(['<svg/>'],'file.svg',{type:'image/svg+xml'}),
   new File(['<svg/>'],'file.png',{type:'image/png'}),
   new File([new Uint8Array(5_000_001)],'file.jpg',{type:'image/jpeg'}),
   new File(['not a leaflet'],'file.pdf',{type:'application/pdf'})
  ])try{await preparePicture(f);}catch{failures.push(f.name);}
  const rejected=[];
  for(const item of [
   {width:1101,height:1,pixels:''},{width:1000,height:1000,pixels:''},
   {width:1,height:1,pixels:'AAAA'},{width:1,height:1,pixels:'!!!!'},{width:'1',height:1,pixels:'AAA='}
  ])try{drawPicture(document.createElement('canvas'),item);}catch{rejected.push(true);}
  return {pictures,failures,rejected:rejected.length};
 });
 expect(results.failures).toHaveLength(4);
 expect(results.rejected).toBe(5);
 expect(results.pictures[0].first).toEqual([255,0,0,255]);
 expect(results.pictures[0].last).toEqual([255,255,255,255]);
 for(const picture of results.pictures)expect(picture).toMatchObject({width:8,height:4,bytes:64});
});
