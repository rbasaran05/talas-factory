import {z} from 'zod';
const text=z.string().trim().min(1).max(140);
const amount=z.number().nonnegative().max(100000000).refine(n=>Math.abs(n*1000-Math.round(n*1000))<0.00001);
export const supplyAction=z.discriminatedUnion('action',[
 z.object({action:z.literal('request'),name:text,sourceJob:z.string().uuid().optional(),unit:z.enum(['kg','m','adet']).default('adet'),quantity:amount.refine(n=>n>0)}),
 z.object({action:z.literal('send'),name:text,supplier:text,quantity:amount.refine(n=>n>0),job:text,lot:text}),
 z.object({action:z.literal('bid'),supplier:text,unitCents:z.number().int().positive().max(1e10)}),
 z.object({action:z.literal('award'),supplier:text}),
 z.object({action:z.literal('receive'),accepted:amount,rejected:amount,reference:text,warehouse:z.object({heat:text,rack:text,certificate:z.string().trim().max(140)}).optional()})
]);
export type SupplyCase={unit:'kg'|'m'|'adet';name:string;type:'purchase'|'outside';stage:'requested'|'ordered'|'closed';quantity:number;open:number;accepted:number;rejected:number;supplier:string;job:string;lot:string;unitCents:number|null;bids:{supplier:string;unitCents:number}[];references:string[]};
export function applyCase(before:SupplyCase|null,raw:unknown):SupplyCase{
 const event=supplyAction.parse(raw);
 if(event.action==='request'||event.action==='send'){
  if(before)throw Error('Bu kayıt daha önce açılmış.');
  const outside=event.action==='send';
  const unit=event.action==='request'?event.unit:'adet';if(unit==='adet'&&!Number.isInteger(event.quantity))throw Error('Adet tam sayı olmalıdır.');
  return {unit,name:event.name,type:outside?'outside':'purchase',stage:outside?'ordered':'requested',quantity:event.quantity,open:outside?event.quantity:0,accepted:0,rejected:0,supplier:outside?event.supplier:'',job:outside?event.job:'',lot:outside?event.lot:'',unitCents:null,bids:[],references:[]};
 }
 if(!before)throw Error('Talep veya fason gönderimi bulunamadı.');
 if(event.action==='receive'){
  if((before.unit??'adet')==='adet'&&![event.accepted,event.rejected].every(Number.isInteger))throw Error('Adet tam sayı olmalıdır.');
  const received=Math.round((event.accepted+event.rejected)*1000)/1000;
  if(before.stage!=='ordered'||!received||received>before.open||before.references.includes(event.reference))throw Error('Belge tekrar ediyor veya açık miktar yetersiz.');
  const open=Math.round((before.open-received)*1000)/1000;
  return {...before,open,stage:open?'ordered':'closed',accepted:Math.round((before.accepted+event.accepted)*1000)/1000,rejected:Math.round((before.rejected+event.rejected)*1000)/1000,references:[...before.references,event.reference]};
 }
 if(before.stage!=='requested')throw Error('Siparişe bağlanan talep değiştirilemez.');
 if(event.action==='bid'){
  return {...before,bids:[...before.bids.filter(b=>b.supplier!==event.supplier),{supplier:event.supplier,unitCents:event.unitCents}]};
 }
 const bid=before.bids.find(b=>b.supplier===event.supplier);
 if(!bid)throw Error('Kayıtlı tedarikçi teklifini seçin.');
 return {...before,...bid,stage:'ordered',open:before.quantity};
}
