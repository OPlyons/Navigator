// Keep PDF parsing entirely on the submitter's device. Only the selected renderer,
// its decoder worker and static font support are copied, never the viewer or sandbox.
import {copyFile,cp,mkdir} from 'node:fs/promises';
import path from 'node:path';

export async function buildCommunityPdf({root,out}){
 const module=path.join(root,'node_modules/pdfjs-dist');
 const assets=path.join(out,'community/leaflet');
 await mkdir(assets,{recursive:true});
 // Our preview server serves .js as JavaScript. These are still ES modules.
 for(const name of ['pdf','pdf.worker']){
  await copyFile(path.join(module,'legacy/build',name+'.min.mjs'),path.join(assets,name+'.js'));
 }
 for(const dir of ['cmaps','standard_fonts'])await cp(path.join(module,dir),path.join(assets,dir),{recursive:true});
 // Scanned PDF pages can use JBIG2 or JPEG 2000. Supply only their static
 // JavaScript decoders, excluding WebAssembly and the optional JS evaluator.
 for(const decoder of ['jbig2','openjpeg']){
  for(const name of [decoder+'_nowasm_fallback.js','LICENSE_'+decoder.toUpperCase(),'LICENSE_PDFJS_'+decoder.toUpperCase()]){
   await copyFile(path.join(module,'wasm',name),path.join(assets,name));
  }
 }
 await copyFile(path.join(module,'LICENSE'),path.join(assets,'LICENSE.txt'));
}
