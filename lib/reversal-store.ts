import {z} from 'zod';
import {allowed,canApproveReversal,type Access,type Right} from './access.ts';
import {RecordError} from './crm-store.ts';
import type {Quote} from './quote-domain.ts';
import type {ProductionJob} from './erp-domain.ts';
import type {Shipment} from './shipment-domain.ts';
import {isJobKind,reverseJob,reverseQuote,reversalLabels,type Candidate,type ReversalKind} from './reversal-domain.ts';

const kindSchema=z.enum(Object.keys(reversalLabels) as [ReversalKind,...ReversalKind[]]);
const requestSchema=z.object({kind:kindSchema,id:z.string().uuid(),item:z.string().max(100).default(''),revision:z.number().int().positive(),reason:z.string().trim().min(1).max(1200)}).strict();
const reviewSchema=z.object({id:z.string().uuid(),decision:z.enum(['approved','rejected']),note:z.string().trim().max(1200)}).strict();
const rights:Record<ReversalKind,Right>={sent:'editSales',quote:'editSales',restore:'editSales',order:'editSales',job:'editPlanning',production:'editProduction',quality:'editQuality',shipment:'editShipment',invoice:'editAccounting',payment:'editAccounting'};
const columns='id,kind,target,item,revision,label,reason,requester,requester_name,requested_at,status,reviewer_name,reviewed_at,review_note';
type Row={id:string;kind:ReversalKind;target:string;item:string;revision:number;label:string;requester:string;requester_subject:string|null;status:string};
const depsJob="NOT EXISTS(SELECT 1 FROM erp_shipment_lines s WHERE s.owner=t.owner AND s.job_id=t.id) AND NOT EXISTS(SELECT 1 FROM erp_work_orders c WHERE c.owner=t.owner AND json_extract(c.data,'$.rework.sourceJobId')=t.id AND c.stage<>'cancelled') AND NOT EXISTS(SELECT 1 FROM crm_quotes q WHERE q.owner=t.owner AND q.id=t.quote_id AND EXISTS(SELECT 1 FROM json_each(q.data,'$.invoices') i,json_each(i.value,'$.lines') l WHERE json_extract(l.value,'$.lineId')=t.line_id AND json_extract(l.value,'$.quantity')>COALESCE((SELECT SUM(quantity) FROM erp_shipment_lines WHERE owner=t.owner AND quote_id=t.quote_id AND line_id=t.line_id),0)))";
const depsQuote="NOT EXISTS(SELECT 1 FROM erp_work_orders j WHERE j.owner=t.owner AND j.quote_id=t.id AND j.stage<>'cancelled') AND NOT EXISTS(SELECT 1 FROM erp_shipment_lines s WHERE s.owner=t.owner AND s.quote_id=t.id) AND NOT EXISTS(SELECT 1 FROM json_each(t.data,'$.lines') l,json_each(l.value,'$.simpleDispatches') d WHERE CAST(json_extract(d.value,'$.quantity') AS INTEGER)>0) AND NOT EXISTS(SELECT 1 FROM json_each(t.data,'$.lines') l WHERE json_extract(l.value,'$.simpleProduction.active.startedAt') IS NOT NULL OR CAST(json_extract(l.value,'$.simpleProduction.completedQuantity') AS INTEGER)>0)";
const depsShipment=`EXISTS(SELECT 1 FROM crm_quotes q WHERE q.owner=t.owner AND q.id=t.quote_id AND q.deleted_at IS NULL
 AND NOT EXISTS(SELECT 1 FROM erp_shipment_lines current WHERE current.owner=t.owner AND current.shipment_id=t.id
 AND COALESCE((SELECT SUM(json_extract(l.value,'$.quantity')) FROM json_each(q.data,'$.invoices') i,json_each(i.value,'$.lines') l WHERE json_extract(l.value,'$.lineId')=current.line_id),0)
 > COALESCE((SELECT SUM(s.quantity) FROM erp_shipment_lines s WHERE s.owner=t.owner AND s.quote_id=q.id AND s.line_id=current.line_id AND s.shipment_id<>t.id),0)))`;
function source(k:ReversalKind){return k==='shipment'?'erp_shipments':isJobKind(k)?'erp_work_orders':'crm_quotes';}
function criteria(k:ReversalKind){
 if(k==='shipment')return "json_extract(t.data,'$.reversedAt') IS NULL AND "+depsShipment;
 const deps=isJobKind(k)?depsJob:k==='quote'||k==='sent'||k==='order'?depsQuote:'1';
 return 't.deleted_at IS NULL AND '+deps;
}
export class ReversalStore {
 constructor(privateDb:D1Database,privateAccess:Access){this.db=privateDb;this.a=privateAccess;}
 private db:D1Database;private a:Access;
 private owner(){return this.a.ownerId;}
 private can(k:ReversalKind){return (allowed(this.a,rights[k])||k==='job'&&allowed(this.a,'editProduction'))&&(isJobKind(k)||k==='shipment'?allowed(this.a,'erp'):allowed(this.a,'quotes'));}
 async page(){
  const manager=canApproveReversal(this.a),history=await this.db.prepare('SELECT '+columns+' FROM reversal_requests WHERE owner=?'+(manager?'':' AND requester=?')+' ORDER BY requested_at DESC LIMIT 200').bind(this.owner(),...(manager?[]:[this.a.member.id])).all();
  return {history:history.results,manager,memberId:this.a.member.id,kinds:Object.keys(rights).filter(k=>this.can(k as ReversalKind))};
 }
 async options(raw:unknown,search:string){
  const k=kindSchema.parse(raw);if(!this.can(k))throw new RecordError(403,'Bu kayıt türüne erişiminiz yok.');
  const table=source(k),rev=k==='shipment'?'1':'revision';
  const filter=k==='shipment'?"json_extract(data,'$.reversedAt') IS NULL":'deleted_at IS NULL';
  const number=k==='shipment'?"json_extract(data,'$.number')":'number';
  const rows=await this.db.prepare('SELECT id,data,'+number+' AS displayNumber,'+rev+' AS version FROM '+table+' WHERE owner=? AND '+filter+" AND instr(lower(COALESCE("+number+",'')||' '||COALESCE(json_extract(data,'$.partNo'),'')||' '||id),lower(?))>0 ORDER BY created_at DESC LIMIT 100").bind(this.owner(),search.slice(0,100)).all<{id:string;data:string;displayNumber:string;version:number}>();
  const candidates:Candidate[]=[];
  for(const r of rows.results){
   const d=JSON.parse(r.data),items=(k==='invoice'||k==='payment')?(d as Quote).invoices.map(i=>({id:i.id,label:i.number})): [{id:'',label:''}];
   for(const i of items){try{if(isJobKind(k))reverseJob(d,k,'');else if(k!=='shipment')reverseQuote(d,k,i.id);}catch{continue;}
    candidates.push({id:r.id,item:i.id,revision:r.version,label:[r.displayNumber,d.partNo,i.label].filter(Boolean).join(' · ')});
   }
  }
  return {candidates};
 }
 private async load(k:ReversalKind,id:string,item:string,revision:number){
  const table=source(k),display=k==='shipment'?"json_extract(data,'$.number')":'number';
  const row=await this.db.prepare('SELECT data,'+display+' AS displayNumber,'+(k==='shipment'?'1':'revision')+' AS version,('+criteria(k)+') AS ok FROM '+table+' AS t WHERE owner=? AND id=?').bind(this.owner(),id).first<{data:string;displayNumber:string;version:number;ok:number}>();
  if(!row||row.version!==revision)throw new RecordError(409,'Kayıt değişti. Listeyi yenileyip yeni talep oluşturun.');
  if(!row.ok)throw new RecordError(409,'Bağlı sevkiyat, fatura, üretim veya telafi kaydı var ya da kayıt kapalı. Önce bağlı işlemleri kontrol edin.');
  const d=JSON.parse(row.data),now=new Date().toISOString();
  if(k!=='invoice'&&k!=='payment'&&item)throw new RecordError(422,'Bu işlem alt kayıt kabul etmiyor.');
  try{
   const next=k==='shipment'?{...d,reversedAt:now}:isJobKind(k)?reverseJob(d as ProductionJob,k,now):reverseQuote(d as Quote,k,item);
   const invoice=(k==='invoice'||k==='payment')?(d as Quote).invoices.find(i=>i.id===item):null;
   return {data:row.data,next,label:[row.displayNumber,d.partNo,invoice?.number].filter(Boolean).join(' · '),now};
  }catch(e){throw new RecordError(422,(e as Error).message);}
 }
 async request(raw:unknown){
  const r=requestSchema.parse(raw);if(!this.can(r.kind))throw new RecordError(403,'Bu işlem için talep yetkiniz yok.');
  const t=await this.load(r.kind,r.id,r.item,r.revision),id=crypto.randomUUID();
  try{await this.db.prepare('INSERT INTO reversal_requests(owner,id,kind,target,item,revision,label,reason,requester,requester_name,requester_subject,requested_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(this.owner(),id,r.kind,r.id,r.item,r.revision,t.label,r.reason,this.a.member.id,this.a.member.name,this.a.nativeSubject??null,t.now).run();}
  catch(e){if(String(e).includes('UNIQUE'))throw new RecordError(409,'Bu işlem için bekleyen bir talep var.');throw e;}
  return {id};
 }
 async review(raw:unknown){
  if(!canApproveReversal(this.a))throw new RecordError(403,'Yönetici onayı gerekli.');
  const r=reviewSchema.parse(raw),req=await this.db.prepare('SELECT * FROM reversal_requests WHERE owner=? AND id=?').bind(this.owner(),r.id).first<Row>();
  if(!req)throw new RecordError(404,'Talep bulunamadı.');
  if(req.status!=='pending')throw new RecordError(409,'Talep zaten sonuçlandı.');
  if(req.requester===this.a.member.id||req.requester_subject&&req.requester_subject===this.a.nativeSubject)throw new RecordError(403,'Talebi farklı bir yönetici incelemeli.');
  if(r.decision==='rejected'&&!r.note)throw new RecordError(422,'Ret nedenini belirtin.');
  const k=req.kind,table=source(k),steps:D1PreparedStatement[]=[];
  let before:string|null=null;
  if(r.decision==='approved'){
   const t=await this.load(k,req.target,req.item,req.revision);before=t.data;
   if(isJobKind(k)){t.next.updatedBy={id:this.a.member.id,name:this.a.member.name};}
   if(k!=='shipment'){t.next.revision=req.revision+1;t.next.updatedAt=t.now;}
   const sql='UPDATE '+table+' AS t SET '+(k==='shipment'?'data=?':'data=?,stage=?,revision=revision+1,updated_at=?')+' WHERE owner=? AND id=? AND '+(k==='shipment'?'':'revision=? AND ')+criteria(k)+" AND EXISTS(SELECT 1 FROM reversal_requests WHERE owner=? AND id=? AND status='pending')";
   steps.push(this.db.prepare(sql).bind(JSON.stringify(t.next),...(k==='shipment'?[]:[t.next.stage,t.now]),this.owner(),req.target,...(k==='shipment'?[]:[req.revision]),this.owner(),req.id));
  }
  steps.push(this.db.prepare("UPDATE reversal_requests SET status=?,reviewer=?,reviewer_name=?,reviewed_at=?,review_note=?,prior_data=? WHERE owner=? AND id=? AND status='pending'"+(steps.length?' AND changes()=1':'')).bind(r.decision,this.a.member.id,this.a.member.name,new Date().toISOString(),r.note,before,this.owner(),req.id));
  if(r.decision==='approved'&&k==='shipment')steps.push(this.db.prepare('DELETE FROM erp_shipment_lines WHERE owner=? AND shipment_id=? AND changes()=1').bind(this.owner(),req.target));
  if(r.decision==='approved'&&isJobKind(k))steps.push(this.db.prepare("INSERT INTO erp_events(owner,id,job_id,action,payload,actor_id,actor_name,created_at,summary) SELECT ?,?,?,'reversal',?,?,?,?,? WHERE changes()=1").bind(this.owner(),req.id,req.target,JSON.stringify({requestId:req.id,kind:k}),this.a.member.id,this.a.member.name,new Date().toISOString(),'Yönetici onayı · '+reversalLabels[k]));
  const result=await this.db.batch(steps);if(!result[0].meta.changes)throw new RecordError(409,'Kayıt veya bağlı işlemler değişti. Talebi inceleyip güncel kayıtla yeniden deneyin.');
  return {status:r.decision};
 }
}
