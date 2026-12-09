import {z} from 'zod';
import type {WorkMachine} from './workshop-domain.ts';

export type PhysicalMachine={hourlyTL?:number;id:string;name:string;machine:WorkMachine};
export function physicalMachineNameKey(name:string){
 return name.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('tr-TR');
}
/** Infer a planning class only while creating a physical machine. A rename does not reclassify saved machines. */
export function inferPhysicalMachineClass(name:string):WorkMachine{
 const term=physicalMachineNameKey(name).normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^a-z0-9]+/g,' ').trim();
 if(/\b(?:torna\w*|lathe|turn(?:ing)?)\b/.test(term))return 'turn';
 if(/\b(?:tel\w*\s+erozyon\w*|wire(?:\s*(?:cut|edm))?)\b/.test(term))return 'wire';
 if(/\b(?:dalma|edm|erozyon\w*|sinker)\b/.test(term))return 'edm';
 if(/\b(?:taslama\w*|grind\w*)\b/.test(term))return 'grind';
 if(/\b(?:5|bes|five)\s*(?:eksen|axis|axes)\b/.test(term))return 'five';
 if(/\b(?:freze\w*|mill\w*|isleme\s+merkezi|machining\s+cent(?:er|re)|(?:3|uc|three)\s*(?:eksen|axis|axes))\b/.test(term))return 'mill';
 return 'custom';
}
export const physicalMachinesSchema=z.array(z.object({
 hourlyTL:z.number().positive().max(1e9).optional(),
 id:z.string().uuid(),
 name:z.string().trim().min(1,'Tezgâh adını girin.').max(100,'Tezgâh adı 100 karakteri aşamaz.'),
 machine:z.enum(['turn','mill','five','wire','edm','grind','custom']),
}).strict()).max(1000).superRefine((items,ctx)=>{
 const ids=new Set<string>(),names=new Set<string>();
 for(const [i,item] of items.entries()){
  const key=physicalMachineNameKey(item.name);
  if(ids.has(item.id)||names.has(key))ctx.addIssue({code:'custom',path:[i,'name'],message:'Her fiziksel tezgâhın adı ve kimliği benzersiz olmalı.'});
  ids.add(item.id);names.add(key);
 }
});
