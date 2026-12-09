import type {Access} from './access.ts';
import {RecordError} from './crm-store.ts';
import {BACKUP_EXCLUSIONS,canBackupScope,canManageData,isDataScope,type DataScope} from './data-center-policy.ts';

const ordered="EXISTS(SELECT 1 FROM json_each(data,'$.lines') WHERE COALESCE(json_extract(value,'$.orderedQuantity'),0)>0 OR COALESCE(json_array_length(value,'$.simpleDispatches'),0)>0)";
const financial="COALESCE(json_array_length(data,'$.invoices'),0)>0";
const MAX_ROWS=2000,MAX_BYTES=8*1024*1024;
type Source={key:string;table:string;filter?:string;select:string;bytes?:string};
const common='id,data,revision,created_at,updated_at,deleted_at';
const safeQuotes="json_remove(data,'$.invoices') AS data";
const sales=`id,number,stage,customer_id,revision,created_at,updated_at,deleted_at,${safeQuotes}`;
const financialData="json_object('invoices',json_extract(data,'$.invoices'),'customer',json_extract(data,'$.customer.name'),'currency',json_extract(data,'$.currency'),'date',json_extract(data,'$.date'))";
const sources:Record<DataScope,Source[]>={
 quotes:[{key:'quotes',table:'crm_quotes',select:sales}],
 orders:[
  {key:'orders',table:'crm_quotes',filter:ordered,select:sales},
  {key:'shipments',table:'erp_shipments',select:'id,quote_id,data,created_at'},
 ],
 ciro:[
  {key:'invoices',table:'crm_quotes',filter:financial,select:`id,number,stage,revision,updated_at,${financialData} AS data`,bytes:financialData},
  {key:'cashBank',table:'ciro_entries',select:'id,data,actor,created_at'},
 ],
 drafts:[
  {key:'drafts',table:'crm_quote_drafts',select:`${common},status`},
  {key:'legacyDrafts',table:'crm_drafts',select:'data,revision,updated_at'},
 ],
 companies:[{key:'companies',table:'crm_companies',select:common}],
 parts:[{key:'parts',table:'workshop_parts',select:common}],
 jobs:[{key:'jobs',table:'erp_work_orders',select:`${common},number,quote_id,line_id,part_id,stage,quantity`}],
};
const excludedKey=/^(?:_.*|password.*|passwd.*|parola.*|authorization|credentials?|.*token|.*secret|.*apikey|clientidsecret)$/;
function safeData(value:unknown):unknown{
 if(Array.isArray(value))return value.map(safeData);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>!excludedKey.test(key.toLowerCase().replace(/[- ]/g,''))).map(([key,entry])=>[key,safeData(entry)]));
 return value;
}

export class DataBackupStore{
 constructor(privateDb:D1Database,access:Access){this.db=privateDb;this.access=access;}
 private db:D1Database;private access:Access;
 async export(input:unknown){
  if(!canManageData(this.access))throw new RecordError(403,'Bu işlem için bir yönetici hesabıyla giriş yapın.');
  if(!Array.isArray(input)||input.length<1||input.length>Object.keys(sources).length||!input.every(isDataScope))throw new RecordError(422,'En az bir geçerli veri kapsamı seçin.');
  const scopes=[...new Set(input as DataScope[])];
  if(scopes.some(scope=>!canBackupScope(this.access,scope)))throw new RecordError(403,'Seçilen veri kapsamlarından birine erişim yetkiniz yok.');
  const data:Record<string,unknown[]>={};
  let totalRows=0,totalBytes=0;
  for(const scope of scopes){for(const item of sources[scope]){
   const from=`FROM ${item.table} WHERE owner=?${item.filter?' AND '+item.filter:''}`;
   const bytes=item.bytes??'data';
   // Capacity limits are calculated before rows are brought into application memory.
   const summary=await this.db.prepare(`SELECT count(*) AS count,COALESCE(SUM(length(CAST(${bytes} AS BLOB))),0) AS bytes ${from}`).bind(this.access.ownerId).first<{count:number;bytes:number}>();
   if(!summary)throw new RecordError(503,'Veri kapsamı okunamadı.');
   if(totalRows+summary.count>MAX_ROWS||totalBytes+summary.bytes>MAX_BYTES)throw new RecordError(413,'Seçim dışa aktarma sınırını aşıyor. Kapsamları tek tek seçin; tek kapsam da büyükse sistem yedeğini kullanın.');
   const rows=await this.db.prepare(`SELECT ${item.select} ${from} ORDER BY rowid LIMIT ?`).bind(this.access.ownerId,MAX_ROWS-totalRows+1).all<Record<string,unknown>&{data:string}>();
   totalRows+=rows.results.length;
   if(totalRows>MAX_ROWS)throw new RecordError(413,'Kayıt sayısı dışa aktarma sınırını aşıyor.');
   data[item.key]=rows.results.map(({data:json,...row})=>{
    totalBytes+=new TextEncoder().encode(json).byteLength;
    if(totalBytes>MAX_BYTES)throw new RecordError(413,'Veri boyutu dışa aktarma sınırını aşıyor.');
    return {...row,data:safeData(JSON.parse(json))};
   });
  }}
  return {schema:'talas-business-export/v1',exportedAt:new Date().toISOString(),scopes,exclusions:BACKUP_EXCLUSIONS,info:'Seçili iş verilerinin JSON kopyasıdır; tam sistem yedeği veya geri yükleme paketi değildir.',data};
 }
}
