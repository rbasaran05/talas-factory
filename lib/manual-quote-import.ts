type NamedFile={name:string;size:number;lastModified:number};
export const MANUAL_MAX_LINES=500;
export const manualSizeLimits={step:50*1024*1024,drawing:30*1024*1024,photo:30*1024*1024};
export function manualFileKind(name:string){
 return /\.(step|stp)$/i.test(name)?'step':/\.pdf$/i.test(name)?'drawing':/\.(jpe?g|png)$/i.test(name)?'photo':null;
}
export const manualStem=(name:string)=>name.replace(/\.[^.]+$/,'').trim();
export function manualFilesError(files:readonly NamedFile[]){
 for(const f of files){const kind=manualFileKind(f.name);
  if(!kind)return f.name+': STEP, PDF, JPG veya PNG seçin.';
  if(!f.size||f.size>manualSizeLimits[kind])return f.name+': Dosya boş veya '+(manualSizeLimits[kind]>>20)+' MB sınırını aşıyor.';
 }
 return '';
}
export function groupManualFiles<T extends NamedFile>(files:readonly T[]){
 const groups=new Map<string,T[]>();
 for(const f of files){
  const key=manualStem(f.name).normalize('NFKC').toLocaleLowerCase('en-US');
  const candidates=groups.get(key)??[];
  if(!candidates.some(v=>v.name===f.name&&v.size===f.size&&v.lastModified===f.lastModified))candidates.push(f);
  groups.set(key,candidates);
 }
 return [...groups.values()].flatMap(group=>{
  const types=new Set(group.map(f=>manualFileKind(f.name)));
  // More than one candidate of the same type makes the pairing ambiguous.
  // Keep every candidate as a row rather than silently pairing a wrong drawing.
  return (types.size===group.length?[group]:group.map(f=>[f])).map(bucket=>({
   part:manualStem((bucket.find(f=>manualFileKind(f.name)==='step')??bucket[0]).name).slice(0,200),files:bucket
  }));
 });
}
export function manualOptionalMinutes(value:string){
 const raw=value.trim().replace(',','.');
 if(!raw)return undefined;
 if(!/^\d+(\.\d+)?$/.test(raw)||!Number.isFinite(Number(raw))||Number(raw)>10000000)throw Error('Süreyi 0 ile 10.000.000 dakika arasında girin.');
 return Number(raw);
}
