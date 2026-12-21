// The only submission format is an opaque, flattened raster. Never treat an
// entry from the queue as a file, a URL, HTML, SVG or a browser image source.
const MAX_BYTES=5_000_000, MAX_INPUT_PIXELS=24_000_000;
const MAX_WIDTH=1100, MAX_HEIGHT=1250, MAX_PIXELS=700_000;
const inputTypes={jpeg:'image/jpeg',jpg:'image/jpeg',webp:'image/webp',png:'image/png',pdf:'application/pdf'};
class PictureError extends Error {}
const invalid=()=>new PictureError('Choose a valid JPG, PNG, WebP or single-page PDF.');
function dimensions(width,height){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<=0||height<=0||
    width>MAX_WIDTH||height>MAX_HEIGHT||width*height>MAX_PIXELS)throw invalid();
}
function inputBounds(w,h){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1)throw invalid();
 if(w>16384||h>16384||w*h>MAX_INPUT_PIXELS)throw new PictureError('Choose a smaller picture, up to 24 megapixels.');
}
function fit(canvas,w,h,upscale){
 inputBounds(w,h);
 const scale=Math.min(upscale?Infinity:1,MAX_WIDTH/w,MAX_HEIGHT/h,Math.sqrt(MAX_PIXELS/(w*h)));
 const width=Math.floor(w*scale),height=Math.floor(h*scale);
 dimensions(width,height);
 canvas.width=width;canvas.height=height;
 return scale;
}
function tag(bytes,start,length){return String.fromCharCode(...bytes.subarray(start,start+length));}

// Check the encoded dimensions before the browser allocates the full bitmap.
// Decode again with the browser and verify the resulting size, including EXIF rotation.
function imageHeader(bytes,type){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(type==='image/png'&&tag(bytes,0,8)==='\x89PNG\r\n\x1a\n'&&v.getUint32(8)===13&&tag(bytes,12,4)==='IHDR'){
  return inputBounds(v.getUint32(16),v.getUint32(20));
 }
 if(type==='image/webp'&&tag(bytes,0,4)==='RIFF'&&tag(bytes,8,4)==='WEBP'&&v.getUint32(4,true)+8===bytes.length){
  switch(tag(bytes,12,4)){
   case 'VP8X':
    if(bytes[20]&2)throw new PictureError('Choose a still picture instead of an animation.');
    return inputBounds(1+(v.getUint32(24,true)&0xffffff),1+(v.getUint32(27,true)&0xffffff));
   case 'VP8L':{
    if(bytes[20]!==47)throw invalid();
    const size=v.getUint32(21,true);
    return inputBounds(1+(size&0x3fff),1+((size>>>14)&0x3fff));
   }
   case 'VP8 ':
    if(tag(bytes,23,3)!=='\x9d\x01\x2a')throw invalid();
    return inputBounds(v.getUint16(26,true)&0x3fff,v.getUint16(28,true)&0x3fff);
  }
 }
 if(type==='image/jpeg'&&v.getUint16(0)===0xffd8){
  let p=2;
  while(p<bytes.length&&bytes[p]===0xff){
   while(bytes[p]===0xff)p++;
   const marker=bytes[p++];
   if(marker===0xd9||marker===0xda)break;
   const length=v.getUint16(p);
   if(length<2||p+length>bytes.length)throw invalid();
   if([0xc0,0xc1,0xc2].includes(marker)&&length>=8)return inputBounds(v.getUint16(p+5),v.getUint16(p+3));
   p+=length;
  }
 }
 throw invalid();
}

async function renderImage(canvas,bytes,type){
 imageHeader(bytes,type);
 const image=await createImageBitmap(new Blob([bytes],{type}));
 try{
  fit(canvas,image.width,image.height,false);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
 }finally{image.close();}
}

// Restrict PDF.js support requests to static assets on this site. A PDF can
// never supply a request path, origin, redirect or credentials of its own.
class LocalFontData{
 async fetch({kind,filename}){
  const folder=kind==='cMapUrl'?'cmaps':kind==='standardFontDataUrl'?'standard_fonts':null;
  if(!folder||!/^[-_A-Za-z0-9]+\.(?:bcmap|pfb|ttf)$/.test(filename))throw invalid();
  const url=new URL('./leaflet/'+folder+'/'+filename,import.meta.url);
  const res=await fetch(url,{credentials:'omit',mode:'same-origin',redirect:'error'});
  if(!res.ok)throw invalid();
  return new Uint8Array(await res.arrayBuffer());
 }
}
async function renderLeaflet(canvas,bytes){
 if(tag(bytes,0,5)!=='%PDF-'||!tag(bytes,Math.max(0,bytes.length-2048),2048).includes('%%EOF'))throw invalid();
 const pdfjs=await import('./leaflet/pdf.js');
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('./leaflet/pdf.worker.js',import.meta.url).href;
 const task=pdfjs.getDocument({
  data:bytes, stopAtErrors:true, maxImageSize:MAX_INPUT_PIXELS, canvasMaxAreaInBytes:32_000_000,
  enableXfa:false, disableRange:true, disableStream:true, disableAutoFetch:true,
  useWasm:false, wasmUrl:new URL('./leaflet/',import.meta.url).href,
  disableWorkerRendering:true, useWorkerFetch:false, useSystemFonts:false,
  BinaryDataFactory:LocalFontData, verbosity:0
 });
 let timer,render;
 const convert=async()=>{
  const doc=await task.promise;
  if(doc.numPages!==1)throw new PictureError('Choose a PDF with just one page, or save the page you want as a picture.');
  if(await doc.hasJSActions())throw new PictureError('Choose a static leaflet without interactive features.');
  const page=await doc.getPage(1);
  const initial=page.getViewport({scale:1});
  const scale=fit(canvas,initial.width,initial.height,true);
  // Only paint the page. No viewer, links, scripts, annotations or form layers.
  render=page.render({canvas,viewport:page.getViewport({scale}),background:'#fff',annotationMode:pdfjs.AnnotationMode.DISABLE});
  await render.promise;
 };
 try{
  await Promise.race([convert(),new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(new PictureError('This leaflet took too long to open. Please try a smaller file.')),20_000);
  })]);
 }finally{
  clearTimeout(timer);render?.cancel();void task.destroy().catch(()=>{});
 }
}
function encode(canvas){
 const {width,height}=canvas;
 const {data}=canvas.getContext('2d').getImageData(0,0,width,height);
 const bytes=new Uint8Array(width*height*2);
 for(let i=0,p=0;i<data.length;i+=4){
  // RGB565, most significant byte first.
  bytes[p++]=(data[i]&248)|(data[i+1]>>>5);
  bytes[p++]=((data[i+1]&28)<<3)|(data[i+2]>>>3);
 }
 const chunks=[];
 for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));
 return {width,height,pixels:btoa(chunks.join(''))};
}
export async function preparePicture(file){
 if(!file?.size||file.size>MAX_BYTES)throw new PictureError('Choose a non-empty file up to 5 MB.');
 const ext=/\.(png|jpe?g|webp|pdf)$/i.exec(file.name)?.[1].toLowerCase();
 const type=inputTypes[ext];
 if(!type||(file.type&&file.type!==type))throw invalid();
 const canvas=document.createElement('canvas');
 try{
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes.length!==file.size)throw invalid();
  if(type==='application/pdf')await renderLeaflet(canvas,bytes);
  else await renderImage(canvas,bytes,type);
  return encode(canvas);
 }catch(error){
  if(error instanceof PictureError)throw error;
  if(type==='application/pdf')throw new PictureError('This PDF could not be opened. Try an unprotected one-page PDF or a picture.');
  throw invalid();
 }finally{canvas.width=canvas.height=0;}
}
export function drawPicture(canvas,{width,height,pixels}){
 dimensions(width,height);
 const length=width*height*2;
 if(typeof pixels!=='string'||pixels.length!==4*Math.ceil(length/3))throw invalid();
 let bytes;
 try{bytes=atob(pixels);}catch{throw invalid();}
 if(bytes.length!==length||btoa(bytes)!==pixels)throw invalid();
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height);
 for(let i=0,p=0;i<length;i+=2){
  const rgb=(bytes.charCodeAt(i)<<8)|bytes.charCodeAt(i+1);
  const r=rgb>>>11,g=(rgb>>>5)&63,b=rgb&31;
  image.data[p++]=(r<<3)|(r>>>2);
  image.data[p++]=(g<<2)|(g>>>4);
  image.data[p++]=(b<<3)|(b>>>2);
  image.data[p++]=255;
 }
 ctx.putImageData(image,0,0);
 return canvas;
}
