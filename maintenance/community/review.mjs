// Owner-side utility. No HTTP client, credentials or automatic execution.
// Generate bound statements for one exact reviewed copy, including its picture.
import {deflateSync,crc32} from 'node:zlib';
import {areas,categories,colours,website} from '../../public/community/core.js';
const fields=['area','category','title','body','place','author','url','colour','alt'];
const where=['receipt','submitted_at',...fields,'pictureKey'];
const match=where.map(k=>k+' IS ?').join(' AND ');
const source=`SELECT receipt FROM pending_review WHERE ${match}`;
function validate(row){
 if(!row||!(/^[a-f0-9-]{36}$/.test(row.receipt))||!Number.isSafeInteger(row.submitted_at)||
    !Object.hasOwn(areas,row.area)||!Object.hasOwn(categories,row.category)||!Object.hasOwn(colours,row.colour)||
    (row.pictureKey!==null&&!/^[a-f0-9]{32}$/.test(row.pictureKey)))throw Error('Check the full private review row.');
 const limits={title:70,body:700,place:48,author:60,url:400,alt:180};
 for(const key of fields){
  const s=row[key];
  if(typeof s!=='string'||s!==s.trim()||s.length>(limits[key]??48)||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(s))throw Error('Check '+key);
 }
 if(!row.title||!row.body||!!row.alt!==!!row.pictureKey||website(row.url)!==row.url)throw Error('Check the text, picture description and website.');
}
function paramsFor(row){validate(row);return where.map(k=>row[k]);}
// Edits only change pending items. Reread the edited row for approval.
export function editDraft(before,changes){
 const params=paramsFor(before);
 if(!Object.keys(changes).length||Object.keys(changes).some(k=>!fields.includes(k)))throw Error('Unknown change.');
 const updated={...before,...changes};
 validate(updated);
 return {sql:`UPDATE submissions SET ${fields.map(k=>k+'=?').join(',')},checked_at=0
   WHERE receipt IN (${source}) RETURNING receipt`,params:[...fields.map(k=>updated[k]),...params]};
}
export function releaseReviewed(exact,reviewedPictureKey=null){
 const params=paramsFor(exact);
 if(exact.pictureKey!==reviewedPictureKey)throw Error('The attached image needs separate review.');
 return {sql:`INSERT INTO publications(receipt) ${source} RETURNING id,published_at`,params};
}
// A fresh PNG from bounded, inert RGB565 pixels. Never interpret the source
// as an encoded image or open the submitter's original file.
function uint(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;}
function chunk(type,data){
 const content=Buffer.concat([Buffer.from(type,'ascii'),data]);
 return Buffer.concat([uint(data.length),content,uint(crc32(content))]);
}
export function previewPng({width:w,height:h,pixels}){
 if(!Number.isInteger(w)||w<1||w>1100||!Number.isInteger(h)||h<1||h>1250||w*h>700000||
    typeof pixels!=='string'||pixels.length!==4*Math.ceil(w*h*2/3))throw Error('Invalid picture');
 const src=Buffer.from(pixels,'base64');
 if(src.length!==w*h*2||src.toString('base64')!==pixels)throw Error('Incomplete picture');
 const data=Buffer.alloc((1+w*3)*h);
 for(let y=0,k=0,p=0;y<h;y++){
  data[p++]=0;
  for(let x=0;x<w;x++){
   const rgb=src.readUInt16BE(k);k+=2;
   const r=rgb>>>11,g=(rgb>>>5)&63,b=rgb&31;
   data[p++]=(r<<3)|(r>>>2);data[p++]=(g<<2)|(g>>>4);data[p++]=(b<<3)|(b>>>2);
  }
 }
 const header=Buffer.concat([uint(w),uint(h),Buffer.from([8,2,0,0,0])]);
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(data)),chunk('IEND',Buffer.alloc(0))]);
}
