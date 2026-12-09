import type {CapacitySlot} from './capacity-domain.ts';
import {capacityOverlap} from './capacity-domain.ts';
import {physicalMachineNameKey,type PhysicalMachine} from './physical-machines.ts';
import {invalidDateRange,matchesRecord,type RecordFilters} from './record-filters.ts';
import {WORK_MACHINES,type WorkMachine} from './workshop-domain.ts';
import type {PlanPicturePart} from './plan-picture.ts';

export type CapacityMachine=Pick<PhysicalMachine,'id'|'name'|'machine'>;
export type CapacityLane={key:string;name:string;type?:WorkMachine;rows:CapacitySlot[]};
export type CapacityFilters=RecordFilters&{type?:WorkMachine|'unknown'};
export const capacityLocalStamp=(value:number)=>new Date(value+3*3600000).toISOString().slice(0,16);
export const capacityDisplay=(value:number)=>new Date(value).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul',dateStyle:'short',timeStyle:'short'});
const asType=(name?:string):WorkMachine|undefined=>name&&Object.hasOwn(WORK_MACHINES,name)?name as WorkMachine:undefined;

export function capacityLanes(rows:CapacitySlot[],machines:CapacityMachine[]):CapacityLane[]{
 const lanes=new Map<string,CapacityLane>();
 for(const m of machines){const key=physicalMachineNameKey(m.name);lanes.set(key,{key,name:m.name,type:m.machine,rows:[]});}
 for(const r of rows){
  const key=physicalMachineNameKey(r.machine);
  let lane=lanes.get(key);
  if(!lane){lane={key,name:r.machine,rows:[]};lanes.set(key,lane);}
  lane.rows.push(r);
 }
 return [...lanes.values()].map(lane=>{
  const types=new Set(lane.rows.map(x=>asType(x.machine_class)).filter(Boolean));
  return {...lane,type:lane.type??(types.size===1?[...types][0]:undefined),rows:lane.rows.sort((a,b)=>a.start_at-b.start_at||a.id.localeCompare(b.id))};
 });
}

export function filterCapacityLanes(lanes:CapacityLane[],{type,...filters}:CapacityFilters){
 const active=!!(filters.from||filters.to||filters.part?.trim()||filters.customer?.trim());
 return lanes.filter(lane=>!type||lane.type===type||(!lane.type&&type==='unknown')).map(lane=>({...lane,rows:lane.rows.filter(r=>!invalidDateRange(filters)&&(!filters.from||capacityLocalStamp(r.end_at-1).slice(0,10)>=filters.from)&&(!filters.to||capacityLocalStamp(r.start_at).slice(0,10)<=filters.to)&&matchesRecord({parts:[r.part_no],customer:r.customer_name},{part:filters.part,customer:filters.customer}))})).filter(lane=>!active||lane.rows.length>0);
}

export function capacityPicture(slot:CapacitySlot):PlanPicturePart {
 let ids:unknown=[];try{if(slot.drawing_ids)ids=JSON.parse(slot.drawing_ids);}catch{}
 return {l:{partNo:slot.part_no,modelAssetId:slot.model_id??null,thumbnailAssetId:slot.thumbnail_id??null,drawingAssetIds:Array.isArray(ids)?ids.filter((v):v is string=>typeof v==='string'):[]}};
}
export function capacityReportRows(lanes:CapacityLane[]){
 return lanes.flatMap(lane=>lane.rows.map((slot,i)=>({group:lane.name,headings:['Sıra','Tezgâh','Tür','İş emri','Parça no','Müşteri','Müşteri termini','Operasyon','Başlangıç','Bitiş','Süre (dk)','Adet','Geçerlilik'],cells:[i+1,lane.name,lane.type?WORK_MACHINES[lane.type]:'Sınıflandırılmamış',slot.job_number,slot.part_no,slot.customer_name??'',slot.requested_delivery_date??'',slot.operation_name,capacityDisplay(slot.start_at),capacityDisplay(slot.end_at),(slot.end_at-slot.start_at)/60000,slot.quantity??'',slot.stale_operation?'Eski rota':'Güncel']})));
}

/** Schedule a single card relative to a neighbour; never shift any other booking. */
export function capacityPlacement(source:CapacitySlot,target:CapacitySlot,position:'before'|'after',rows:CapacitySlot[],period:{start:number;end:number}){
 if(source.id===target.id||source.stale_operation||target.stale_operation)return null;
 if(source.machine_class&&target.machine_class&&source.machine_class!==target.machine_class)return null;
 const length=source.end_at-source.start_at,start_at=position==='before'?target.start_at-length:target.end_at;
 const candidate={start_at,end_at:start_at+length,machine:target.machine};
 if(candidate.start_at<period.start||candidate.end_at>period.end)return null;
 if(rows.some(existing=>!existing.stale_operation&&existing.id!==source.id&&physicalMachineNameKey(existing.machine)===physicalMachineNameKey(target.machine)&&capacityOverlap(existing,candidate)))return null;
 return candidate;
}
