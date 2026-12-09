import type {PlanLane} from './plan-sequence.ts';
import {matchesRecord,recordTerm,type RecordFilters} from './record-filters.ts';
import type {WorkMachine} from './workshop-domain.ts';

export type MachineLane=PlanLane&{machine?:WorkMachine};
export type MachineClass='all'|'unassigned'|WorkMachine;
export const planCardFilterActive=(f:RecordFilters)=>!!(f.from||f.to||recordTerm(f.part)||recordTerm(f.customer));

export function filterPlanLanes(lanes:MachineLane[],type:MachineClass,criteria:RecordFilters){
 const partial=planCardFilterActive(criteria);
 return lanes
  .filter(lane=>type==='all'||(type==='unassigned'?!lane.id:lane.machine===type))
  .map(lane=>partial?{...lane,parts:lane.parts.filter(({q,l})=>matchesRecord({date:q.date,parts:[l.partNo],customer:q.customer.name},criteria))}:lane);
}

export function parsePlanMinutes(raw:string){
 const value=raw.trim();
 if(!value)return null;
 const minutes=Number(value.replace(',','.'));
 if(!/^\d+(?:[.,]\d{1,3})?$/.test(value)||!(minutes>0)||minutes>10_000_000)throw Error('0’dan büyük bir dakika girin (en fazla üç ondalık basamak).');
 return minutes;
}
