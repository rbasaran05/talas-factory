import type {ProductionJob} from './erp-domain.ts';
export function productionIdentity(job:Pick<ProductionJob,'packageId'|'number'|'rework'>){return job.packageId&&!job.rework?job.number.replace(/\/\d+$/,''):job.number;}
export type ProductionGroup={id:string;number:string;customer:string;legacy:boolean;jobs:ProductionJob[]};
/** Presentation only: saved job IDs, revisions and allocations remain independent. */
export function productionGroups(jobs:ProductionJob[]):ProductionGroup[]{const groups=new Map<string,ProductionGroup>();for(const job of jobs){const id=job.rework?job.id:job.packageId??job.id;let group=groups.get(id);if(!group){group={id,number:productionIdentity(job),customer:job.customerName,legacy:!job.packageId,jobs:[]};groups.set(id,group);}group.jobs.push(job);}return [...groups.values()];}
export function canEditDrawingRevision(job:ProductionJob){return !job.operations.some(o=>o.startedAt||o.actualMinutes>0||o.good>0||o.scrap>0||o.done);}

export function routeProgress(jobs:Pick<ProductionJob,'operations'>[]){const total=jobs.reduce((n,j)=>n+j.operations.length,0),done=jobs.reduce((n,j)=>n+j.operations.filter(o=>o.done).length,0);return {done,total,percent:total?Math.round(done/total*100):0};}
export function productionStatus(job:Pick<ProductionJob,'stage'|'accepted'|'rejected'>){return job.stage==='completed'?`${job.accepted} Kabul / ${job.rejected} Ret`:null;}
