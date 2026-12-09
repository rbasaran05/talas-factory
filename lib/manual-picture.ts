const previews=new WeakMap<File[],Promise<File|null>>();
const stored=new WeakMap<File[],Promise<File|null>>();
let active=0;
const waiting:(()=>void)[]=[];
async function limited<T>(fn:()=>Promise<T>){
 if(active>=2)await new Promise<void>(resolve=>waiting.push(resolve));else active++;
 try{return await fn();}finally{const next=waiting.shift();if(next)next();else active--;}
}
async function canvasPNG(image:ImageBitmap,max:number,name:string){
 const scale=Math.min(max/Math.max(image.width,image.height),1),canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,canvas.width,canvas.height);
 const blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,'image/png'));
 return blob?new File([blob],name,{type:'image/png'}):null;
}
async function render(files:File[]){
 const photo=files.find(f=>/\.(png|jpe?g)$/i.test(f.name));
 if(photo){try{const image=await createImageBitmap(photo);try{const rendered=await canvasPNG(image,1400,'parca.png');if(rendered)return rendered;}finally{image.close();}}catch{}}
 const model=files.find(f=>/\.ste?p$/i.test(f.name));
 if(model){try{const {importCad}=await import('./cad-import'),{modelThumbnailFile}=await import('./model-thumbnail');return await modelThumbnailFile(await importCad(model),960,720);}catch{}}
 const drawing=files.find(f=>/\.pdf$/i.test(f.name));
 if(drawing){try{const {drawingPicture}=await import('./plan-picture');const bytes=await drawingPicture(drawing,1400);if(bytes)return new File([bytes as BlobPart],'teknik-resim.png',{type:'image/png'});}catch{}}
 return null;
}
export function manualPicture(files:File[]){let pending=previews.get(files);if(!pending){pending=files.length?limited(()=>render(files)):Promise.resolve(null);previews.set(files,pending);}return pending;}
async function shrink(files:File[]){
 const high=await manualPicture(files);if(!high)return null;
 const image=await createImageBitmap(high);
 try{for(const limit of [512,448,384,320,256,192,128]){const result=await canvasPNG(image,limit,high.name);if(result&&result.size<=200*1024)return result;}}finally{image.close();}
 return null;
}
export function manualStoredPicture(files:File[]){let pending=stored.get(files);if(!pending){pending=shrink(files);stored.set(files,pending);}return pending;}
