import {allowed,type Access,type Right} from './access.ts';
import {searchSQL,searchText} from './workspace-lists.ts';
import {RecordError} from './crm-store.ts';
export const RECYCLE_KINDS={quote:{table:'crm_quotes',right:'quotes',label:'Teklifler'},draft:{table:'crm_quote_drafts',right:'batch',label:'Teklif taslakları'},company:{table:'crm_companies',right:'companies',label:'Firmalar'},part:{table:'workshop_parts',right:'workshop',label:'Kayıtlı parçalar'},job:{table:'erp_work_orders',right:'erp',label:'İş emirleri'}} as const;
export type RecycleKind=keyof typeof RECYCLE_KINDS;
const positiveOrder="EXISTS(SELECT 1 FROM json_each(data,'$.lines') WHERE COALESCE(json_extract(value,'$.orderedQuantity'),0)>0 OR COALESCE(json_array_length(value,'$.simpleDispatches'),0)>0)";
const archiveChecks:Record<RecycleKind,{reason:string;when:string;status?:number}[]>={
 quote:[
  {when:"stage<>'cancelled'",reason:'Önce İptal ve iade talepleri ekranından iptal onayı alın.',status:409},
  {when:`${positiveOrder} OR COALESCE(json_array_length(data,'$.invoices'),0)>0 OR EXISTS(SELECT 1 FROM erp_work_orders w WHERE w.owner=crm_quotes.owner AND w.quote_id=crm_quotes.id) OR EXISTS(SELECT 1 FROM erp_shipments s WHERE s.owner=crm_quotes.owner AND s.quote_id=crm_quotes.id)`,reason:'Sipariş, sevk, fatura veya iş emri geçmişi korunur.'},
 ],
 draft:[{when:"status<>'active'",reason:'Teklife dönüştürülen taslağın geçmişi korunur.'}],
 company:[{when:"EXISTS(SELECT 1 FROM crm_quotes q WHERE q.owner=crm_companies.owner AND q.customer_id=crm_companies.id) OR EXISTS(SELECT 1 FROM crm_quote_drafts d WHERE d.owner=crm_companies.owner AND json_extract(d.data,'$.customerId')=crm_companies.id) OR EXISTS(SELECT 1 FROM crm_drafts d WHERE d.owner=crm_companies.owner AND json_extract(d.data,'$.customerId')=crm_companies.id)",reason:'Bağlı teklif, sipariş veya taslak var.'}],
 part:[{when:"EXISTS(SELECT 1 FROM erp_work_orders w WHERE w.owner=workshop_parts.owner AND w.part_id=workshop_parts.id)",reason:'Bağlı iş emri geçmişi korunur.'}],
 job:[{when:"stage<>'cancelled' OR COALESCE(json_extract(data,'$.accepted'),0)>0 OR COALESCE(json_extract(data,'$.rejected'),0)>0 OR EXISTS(SELECT 1 FROM json_each(data,'$.operations') o WHERE COALESCE(json_extract(o.value,'$.actualMinutes'),0)>0 OR COALESCE(json_extract(o.value,'$.good'),0)>0 OR COALESCE(json_extract(o.value,'$.scrap'),0)>0 OR COALESCE(json_extract(o.value,'$.done'),0)>0 OR json_extract(o.value,'$.startedAt') IS NOT NULL) OR EXISTS(SELECT 1 FROM erp_events e WHERE e.owner=erp_work_orders.owner AND e.job_id=erp_work_orders.id) OR EXISTS(SELECT 1 FROM erp_shipment_lines l WHERE l.owner=erp_work_orders.owner AND l.job_id=erp_work_orders.id) OR EXISTS(SELECT 1 FROM erp_capacity_slots s WHERE s.owner=erp_work_orders.owner AND s.job_id=erp_work_orders.id)",reason:'Yalnızca iptal edilmiş ve gerçekleşme, kapasite veya işlem geçmişi olmayan iş emri taşınabilir.'}],
};
function archiveCase(kind:RecycleKind,field:'status'|'reason'){
 return 'CASE '+archiveChecks[kind].map(check=>'WHEN ('+check.when+') THEN '+(field==='status'?check.status??422:"'"+check.reason.replaceAll("'","''")+"'")).join(' ')+' ELSE NULL END';
}

export class RecycleStore {
 private db:D1Database;private access:Access;constructor(db:D1Database,access:Access){this.db=db;this.access=access;}
 private require(kind?:string){if(!allowed(this.access,'deleteRecords'))throw new RecordError(403,'Kayıt silme / geri yükleme yetkiniz yok.');if(kind&&(!Object.hasOwn(RECYCLE_KINDS,kind)||!allowed(this.access,RECYCLE_KINDS[kind as RecycleKind].right as Right)))throw new RecordError(403,'Bu kayıt türüne erişiminiz yok.');}
 private source(kind:string){this.require(kind);return RECYCLE_KINDS[kind as RecycleKind].table;}
 async retention(days?:number){this.require();if(days!==undefined){if(!this.access.isOwner&&this.access.member.role!=='admin')throw new RecordError(403,'Saklama süresini yalnız yönetici değiştirebilir.');if(![30,60,90].includes(days))throw new RecordError(422,'Saklama süresi 30, 60 veya 90 gün olmalı.');await this.db.prepare('INSERT INTO recycle_settings(owner,days) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET days=excluded.days').bind(this.access.ownerId,days).run();}return (await this.db.prepare('SELECT days FROM recycle_settings WHERE owner=?').bind(this.access.ownerId).first<{days:number}>())?.days??30;}
 async list(){this.require();const result=await this.db.prepare('SELECT * FROM record_recycle WHERE owner=? ORDER BY deleted_at DESC LIMIT 500').bind(this.access.ownerId).all<{kind:RecycleKind;id:string;label:string;deleted_at:string;expires_at:string;actor:string}>();return {retentionDays:await this.retention(),items:result.results.filter(r=>allowed(this.access,RECYCLE_KINDS[r.kind].right)).map(r=>({...r,expired:r.expires_at<=new Date().toISOString()}))};}
 async records(kind:string,q=''){
  const table=this.source(kind),term=searchText(q);
  const label=`COALESCE(${kind==='quote'||kind==='job'?'number,':''} json_extract(data,'$.number'),json_extract(data,'$.name'),json_extract(data,'$.title'),json_extract(data,'$.value.title'),json_extract(data,'$.value.line.partNo'),id)`;
  const r=await this.db.prepare(`SELECT id,revision,${label} AS label FROM ${table} WHERE owner=? AND deleted_at IS NULL ${term?`AND instr(${searchSQL(label+' || '+ 'id')},?)>0`:''} ORDER BY updated_at DESC LIMIT 500`).bind(this.access.ownerId,...(term?[term]:[])).all<{id:string;revision:number;label:string}>();
  return r.results;
 }
 async preview(kind:string,id:string,revision:number){
  const table=this.source(kind),key=kind as RecycleKind;
  if(typeof id!=='string'||!id||id.length>100||!Number.isInteger(revision)||revision<1)throw new RecordError(422,'Kayıt kimliği veya sürümü geçersiz.');
  const row=await this.db.prepare(`SELECT revision,${archiveCase(key,'reason')} AS reason,${archiveCase(key,'status')} AS status FROM ${table} WHERE owner=? AND id=? AND deleted_at IS NULL`).bind(this.access.ownerId,id).first<{revision:number;reason:string|null;status:number|null}>();
  if(!row)throw new RecordError(404,'Kayıt bulunamadı.');
  if(row.revision!==revision)throw new RecordError(409,'Kayıt değişti; listeyi yenileyin.');
  return {allowed:!row.reason,reason:row.reason,status:row.status};
 }
 async remove(kind:string,id:string,revision:number){
  const table=this.source(kind),key=kind as RecycleKind;
  const preview=await this.preview(kind,id,revision);
  if(preview.reason)throw new RecordError(preview.status??422,preview.reason);
  const row=await this.db.prepare(`SELECT data FROM ${table} WHERE owner=? AND id=? AND revision=? AND deleted_at IS NULL`).bind(this.access.ownerId,id,revision).first<{data:string}>();
  if(!row)throw new RecordError(409,'Kayıt değişti; listeyi yenileyin.');
  const d=JSON.parse(row.data),now=new Date(),at=now.toISOString(),expires=new Date(now.getTime()+(await this.retention())*86400000).toISOString();
  try{const r=await this.db.batch([this.db.prepare(`UPDATE ${table} SET deleted_at=?,revision=revision+1 WHERE owner=? AND id=? AND revision=? AND deleted_at IS NULL AND (${archiveCase(key,'status')}) IS NULL`).bind(at,this.access.ownerId,id,revision),this.db.prepare(`INSERT INTO record_recycle(owner,kind,id,label,deleted_at,expires_at,actor) SELECT ?,?,?,?,?,?,? WHERE changes()=1 AND EXISTS(SELECT 1 FROM ${table} WHERE owner=? AND id=? AND revision=? AND deleted_at=?) ON CONFLICT(owner,kind,id) DO UPDATE SET label=excluded.label,deleted_at=excluded.deleted_at,expires_at=excluded.expires_at,actor=excluded.actor,purged_at=NULL`).bind(this.access.ownerId,kind,id,d.number||d.name||d.title||d.value?.title||id,at,expires,this.access.member.name,this.access.ownerId,id,revision+1,at)]);
  if(r[0].meta.changes!==1)throw new RecordError(409,'Kayıt veya bağlantıları değişti; kayıt taşınmadı.');
  }catch(e){if(String(e).includes('RECYCLE_REFERENCED'))throw new RecordError(422,'Bağlı sipariş, fatura veya üretim kaydı var; kayıt korunuyor.');throw e;}
  return this.list();
 }
 async restore(kind:string,id:string,revision:number){const table=this.source(kind),row=await this.db.prepare('SELECT expires_at,deleted_at FROM record_recycle WHERE owner=? AND kind=? AND id=?').bind(this.access.ownerId,kind,id).first<{expires_at:string;deleted_at:string}>();if(!row)throw new RecordError(404,'Silinen kayıt bulunamadı.');if(row.expires_at<=new Date().toISOString())throw new RecordError(410,'Geri yükleme süresi doldu.');const r=await this.db.batch([this.db.prepare(`UPDATE ${table} SET deleted_at=NULL,revision=revision+1 WHERE owner=? AND id=? AND revision=? AND deleted_at=? AND EXISTS(SELECT 1 FROM record_recycle WHERE owner=? AND kind=? AND id=? AND expires_at>?)`).bind(this.access.ownerId,id,revision,row.deleted_at,this.access.ownerId,kind,id,new Date().toISOString()),this.db.prepare(`DELETE FROM record_recycle WHERE owner=? AND kind=? AND id=? AND changes()=1 AND EXISTS(SELECT 1 FROM ${table} WHERE owner=? AND id=? AND revision=? AND deleted_at IS NULL)`).bind(this.access.ownerId,kind,id,this.access.ownerId,id,revision+1)]);if(r[0].meta.changes!==1)throw new RecordError(409,'Kayıt değişti; listeyi yenileyin.');return this.list();}
 async expire(){this.require();const rows=await this.db.prepare('SELECT kind,id FROM record_recycle WHERE owner=? AND purged_at IS NULL AND expires_at<=? ORDER BY expires_at LIMIT 50').bind(this.access.ownerId,new Date().toISOString()).all<{kind:RecycleKind;id:string}>();let removed=0;for(const r of rows.results){if(!Object.hasOwn(RECYCLE_KINDS,r.kind))continue;const table=RECYCLE_KINDS[r.kind].table;
 const guard=r.kind==='quote'?"COALESCE(json_array_length(data,'$.invoices'),0)=0 AND NOT EXISTS(SELECT 1 FROM erp_work_orders w WHERE w.owner=crm_quotes.owner AND w.quote_id=crm_quotes.id)":r.kind==='company'?"NOT EXISTS(SELECT 1 FROM crm_quotes q WHERE q.owner=crm_companies.owner AND q.customer_id=crm_companies.id) AND NOT EXISTS(SELECT 1 FROM crm_quote_drafts d WHERE d.owner=crm_companies.owner AND json_extract(d.data,'$.customerId')=crm_companies.id)":r.kind==='part'?"NOT EXISTS(SELECT 1 FROM erp_work_orders w WHERE w.owner=workshop_parts.owner AND w.part_id=workshop_parts.id)":r.kind==='job'?"stage='cancelled' AND COALESCE(json_extract(data,'$.accepted'),0)=0 AND COALESCE(json_extract(data,'$.rejected'),0)=0 AND NOT EXISTS(SELECT 1 FROM json_each(data,'$.operations') o WHERE COALESCE(json_extract(o.value,'$.actualMinutes'),0)>0 OR COALESCE(json_extract(o.value,'$.good'),0)>0 OR COALESCE(json_extract(o.value,'$.scrap'),0)>0 OR COALESCE(json_extract(o.value,'$.done'),0)>0 OR json_extract(o.value,'$.startedAt') IS NOT NULL)":"status='active'";
 const statements=[this.db.prepare(`DELETE FROM ${table} WHERE owner=? AND id=? AND deleted_at IS NOT NULL AND ${guard} AND EXISTS(SELECT 1 FROM record_recycle r WHERE r.owner=${table}.owner AND r.id=${table}.id AND r.kind=? AND r.expires_at<=?)`).bind(this.access.ownerId,r.id,r.kind,new Date().toISOString())];
 const history=r.kind==='part'?['workshop_routes','part_id']:r.kind==='quote'?['crm_quote_price_events','quote_id']:r.kind==='job'?['erp_events','job_id']:null;
 if(history)statements.push(this.db.prepare(`DELETE FROM ${history[0]} WHERE owner=? AND ${history[1]}=? AND NOT EXISTS(SELECT 1 FROM ${table} WHERE owner=? AND id=?)`).bind(this.access.ownerId,r.id,this.access.ownerId,r.id));
 statements.push(this.db.prepare(`UPDATE record_recycle SET purged_at=? WHERE owner=? AND kind=? AND id=? AND NOT EXISTS(SELECT 1 FROM ${table} WHERE owner=? AND id=?)`).bind(new Date().toISOString(),this.access.ownerId,r.kind,r.id,this.access.ownerId,r.id));
 const results=await this.db.batch(statements);removed+=results[0].meta.changes??0;
 }return removed;}
 async page(){const result=await this.list();const items=await Promise.all(result.items.map(async r=>({...r,revision:(await this.db.prepare(`SELECT revision FROM ${RECYCLE_KINDS[r.kind].table} WHERE owner=? AND id=?`).bind(this.access.ownerId,r.id).first<{revision:number}>())?.revision??0})));return {...result,items};}
}
