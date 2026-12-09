import {crmAPI} from './crm-client.ts';
import type {QuoteLine} from './quote-domain';
export type PlanPicturePart={l:Pick<QuoteLine,'partNo'|'modelAssetId'|'thumbnailAssetId'|'drawingAssetIds'>};
async function asset(id:string,name:string,kind:'cad'|'thumbnail'|'drawing'){return crmAPI.file({id,name,kind,size:0,mime:'',createdAt:''});}
export async function picture({l}:PlanPicturePart):Promise<Uint8Array|undefined>{
 if(l.thumbnailAssetId){try{return new Uint8Array(await (await asset(l.thumbnailAssetId,'preview.png','thumbnail')).arrayBuffer());}catch{}}
 if(l.modelAssetId){try{const file=await asset(l.modelAssetId,l.partNo+'.step','cad');
 const {importCad}=await import('./cad-import'),{modelThumbnailFile}=await import('./model-thumbnail');
 return new Uint8Array(await (await modelThumbnailFile(await importCad(file,'mm'))).arrayBuffer());}catch{}}
 if(l.drawingAssetIds.length){
 return drawingPicture(await asset(l.drawingAssetIds[0],'resim.pdf','drawing'));
 }
}
export async function drawingPicture(f:File,maxSize=600){
 const pdf=await import('pdfjs-dist');
 pdf.GlobalWorkerOptions.workerSrc='/vendor/pdf/pdf.worker.min.mjs';
 const task=pdf.getDocument({data:new Uint8Array(await f.arrayBuffer()),useSystemFonts:true});const doc=await task.promise;
 try{const page=await doc.getPage(1),base=page.getViewport({scale:1}),viewport=page.getViewport({scale:maxSize/Math.max(base.width,base.height)}),canvas=document.createElement('canvas');
 canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
 await page.render({canvas,viewport}).promise;const b=await new Promise<Blob|null>(r=>canvas.toBlob(r));if(b)return new Uint8Array(await b.arrayBuffer());}finally{await task.destroy();}
}
