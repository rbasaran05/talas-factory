import {z} from 'zod';
import {boundedJSON,context,failure,json} from '../../../../lib/crm-server';
import {allowed} from '../../../../lib/access';
import {RecordError} from '../../../../lib/crm-store';
import type {ProductionJob} from '../../../../lib/erp-domain';
import {bomRows,explodeBom} from '../../../../lib/bom-explosion';
import {allocateRequirements,jobVariance} from '../../../../lib/planning-review';
import {todayISO,type Quote,lineTotal} from '../../../../lib/quote-domain';
const positive=z.number().int().min(0).max(1e12);
const base={job:z.string().uuid(),revision:z.number().int().nonnegative()};
const schema=z.discriminatedUnion('kind',[
 z.object({...base,kind:z.literal('demand'),material:z.string().trim().min(1).max(140),unit:z.enum(['kg','adet','m']),required:positive.positive()}),
 z.object({...base,kind:z.literal('bom'),rows:bomRows}),
 z.object({...base,kind:z.literal('cost'),materialCents:positive,outsideCents:positive,otherCents:positive,reference:z.string().trim().min(1).max(300)})
]);
export async function GET(r:Request){try{
 const {db,ownerId,access}=await context(r,false,'erp');
 if(!allowed(access,'editPlanning')&&!allowed(access,'editCosts')&&!allowed(access,'users'))throw new RecordError(403,'Planlama yetkisi gerekli.');
 const costs=allowed(access,'editCosts')&&allowed(access,'quotes'),today=todayISO();
 const records=await db.prepare(`SELECT j.data job,q.data quote,d.data demand,d.revision dr,c.data cost,c.revision cr,
 (SELECT MAX(end_at) FROM erp_capacity_slots WHERE owner=j.owner AND job_id=j.id AND invalidated=0) slot,
 0 assigned
 FROM erp_work_orders j JOIN crm_quotes q ON q.owner=j.owner AND q.id=j.quote_id
 LEFT JOIN job_review d ON d.owner=j.owner AND d.job=j.id AND d.kind='demand'
 LEFT JOIN job_review c ON c.owner=j.owner AND c.job=j.id AND c.kind='cost'
 WHERE j.owner=? AND j.deleted_at IS NULL AND j.stage<>'cancelled' ORDER BY json_extract(j.data,'$.dueDate'),j.id`).bind(ownerId).all<{job:string;quote:string;demand:string|null;cost:string|null;slot:number|null;assigned:number;dr:number;cr:number}>();
 const pools=await db.prepare(`SELECT material,unit,SUM(physical-reserved) free,0 inbound FROM stock_balance b WHERE owner=? AND NOT EXISTS(SELECT 1 FROM held_lots h WHERE h.owner=b.owner AND h.lot=b.id) GROUP BY material,unit
 UNION ALL SELECT json_extract(state,'$.name'),coalesce(json_extract(state,'$.unit'),'adet'),0,json_extract(state,'$.open')*1000 FROM supply_events e
 WHERE owner=? AND revision=(SELECT max(revision) FROM supply_events x WHERE x.owner=e.owner AND x.record=e.record)
 AND json_extract(state,'$.type')='purchase' AND json_extract(state,'$.stage')='ordered'`).bind(ownerId,ownerId).all<{material:string;unit:string;free:number;inbound:number}>();
 const jobs=records.results.map(row=>{
  const j:ProductionJob=JSON.parse(row.job),q:Quote=JSON.parse(row.quote),l=q.lines.find(x=>x.id===j.lineId),v=jobVariance(j);
  const cost=row.cost?JSON.parse(row.cost):null,demand=row.demand?JSON.parse(row.demand):null,open=j.stage!=='completed';
  const total=cost&&v.machineCents!==null?v.machineCents+cost.materialCents+cost.outsideCents+cost.otherCents:null;
  const revenue=q.currency==='TRY'&&l&&l.priceSource!=='missing'?lineTotal({...l,quantity:j.accepted}):null;
  return {id:j.id,number:j.number,part:j.partNo,customer:j.customerName,due:j.dueDate,material:j.materialName,open,quality:j.stage==='quality',accepted:j.accepted,
   risk:open&&(j.dueDate<today||!!row.slot&&row.slot>Date.parse(j.dueDate+'T23:59:59+03:00')),
   operationRows:j.operations.map(o=>({id:o.id,name:o.name,planned:o.plannedMinutes*j.quantity+o.setupMinutes,actual:o.actualMinutes})),planned:v.planned,actual:v.actual,scrap:v.scrap,demand,assigned:row.assigned,dr:row.dr??0,cr:row.cr??0,
   ...(costs?{cost,machine:v.machineCents,total,estimated:l?.estimatedCostCents==null?null:l.estimatedCostCents*j.quantity,profit:!open&&total!==null&&revenue!==null?revenue-total:null}:{} )};
 });
 const assigned=await db.prepare(`SELECT m.job,l.material,l.unit,SUM(CASE WHEN m.kind='reserve' THEN qty WHEN m.kind='release' THEN -qty ELSE 0 END) qty FROM stock_moves m JOIN stock_lots l ON l.owner=m.owner AND l.id=m.lot WHERE m.owner=? AND NOT EXISTS(SELECT 1 FROM held_lots h WHERE h.owner=l.owner AND h.lot=l.id) GROUP BY m.job,l.material,l.unit`).bind(ownerId).all<{job:string;material:string;unit:string;qty:number}>();
 const key=(id:string,m:string,u:string)=>JSON.stringify([id,m.trim().toLocaleUpperCase('tr-TR'),u]);
 const held=new Map<string,number>();for(const r of assigned.results){const k=key(r.job,r.material,r.unit);held.set(k,(held.get(k)??0)+r.qty);}
 const needs=jobs.flatMap(j=>j.open&&j.demand?(j.demand.parts??[j.demand]).map((d:{material:string;unit:string;required:number})=>({...d,job:j.id,assigned:held.get(key(j.id,d.material,d.unit))??0})):[]);
 const byJob=new Map<string,ReturnType<typeof allocateRequirements>>();for(const n of allocateRequirements(needs,pools.results)){const arr=byJob.get(n.job)??[];arr.push(n);byJob.set(n.job,arr);}
 return json({jobs:jobs.map(j=>({...j,requirements:byJob.get(j.id)??[],shortage:byJob.get(j.id)?.[0]?.shortage??null})),costs,today});
}catch(e){return failure(e);}}
export async function POST(r:Request){try{
 const {db,ownerId,access,activity}=await context(r,true,'erp');
 const v=schema.parse(await boundedJSON(r,3000));
 if(!allowed(access,v.kind==='cost'?'editCosts':'editPlanning')||access.authMode==='temporary')throw new RecordError(403,'Düzenleme yetkisi gerekli.');
 if(v.kind==='demand'&&v.unit==='adet'&&v.required%1000)throw new RecordError(422,'Adet tam sayı olmalıdır.');
 const {job,revision,...rest}=v;
 const kind=v.kind==='bom'?'demand':v.kind;let fields:unknown=rest;
 if(v.kind==='bom'){
  const source=await db.prepare("SELECT quantity,json_extract(data,'$.partNo') part,json_extract(data,'$.drawingRevision') rev FROM erp_work_orders WHERE owner=? AND id=? AND deleted_at IS NULL").bind(ownerId,job).first<{quantity:number;part:string;rev:string}>();
  if(!source)throw new RecordError(404,'İş emri bulunamadı.');
  try{fields={rows:v.rows,parts:explodeBom(source.part,source.quantity,v.rows),part:source.part,drawingRevision:source.rev,quantity:source.quantity};}catch(e){throw new RecordError(422,(e as Error).message);}
 }
 await activity.run({module:'production',action:'job.'+kind,label:'İş emri plan / maliyet kaydı',targetId:job},async()=>{
 const ok=await db.prepare(`INSERT INTO job_review(owner,job,kind,revision,data,actor)
 SELECT ?,?,?,1,?,? WHERE EXISTS(SELECT 1 FROM erp_work_orders WHERE owner=? AND id=? AND deleted_at IS NULL AND stage<>'cancelled')
 AND (?=0 OR EXISTS(SELECT 1 FROM job_review WHERE owner=? AND job=? AND kind=? AND revision=?))
 ON CONFLICT(owner,job,kind) DO UPDATE SET revision=job_review.revision+1,data=excluded.data,actor=excluded.actor WHERE job_review.revision=?`).bind(ownerId,job,kind,JSON.stringify(fields),access.member.id,ownerId,job,revision,ownerId,job,kind,revision,revision).run();
 if(!ok.meta.changes)throw new RecordError(409,'Kayıt değişti. Listeyi yenileyin.');
 });return json({ok:true});
}catch(e){return failure(e);}}
