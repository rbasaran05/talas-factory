import {DOWNTIME_REASONS} from './erp-domain.ts';
import {searchText,searchSQL} from './workspace-lists.ts';
import {allowed,type Access,type Right} from './access.ts';
import {RecordError} from './crm-store.ts';
import {validISODate} from './quote-domain.ts';
export const REPORT_KINDS={quotes:'Teklifler',orders:'Siparişler',production:'Üretim',quality:'Kalite',downtime:'Duruşlar',activity:'Hareketler'} as const;
export type ReportKind=keyof typeof REPORT_KINDS;
export type ReportRow={id:string;date:string;number:string;part:string;customer:string;status:string;quantity:number;accepted:number;rejected:number;scrap:number;minutes:number;amount:number|null;currency:string;reason:string;actor:string};
export type ReportPage={rows:ReportRow[];truncated:boolean;generatedAt:string;kinds:ReportKind[]};
export function reportKinds(access:Access):ReportKind[]{return (Object.keys(REPORT_KINDS) as ReportKind[]).filter(k=>k==='activity'||allowed(access,(['quotes','orders'].includes(k)?'quotes':'erp') as Right));}
export function reportCSV(rows:ReportRow[]){const columns:(keyof ReportRow)[]=['date','number','part','customer','status','quantity','accepted','rejected','scrap','minutes','amount','currency','reason','actor'];const cell=(v:unknown)=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"';return '\ufeff'+[columns.map(cell).join(';'),...rows.map(row=>columns.map(key=>cell(row[key])).join(';'))].join('\r\n');}
export async function workshopReport(db:D1Database,access:Access,params:URLSearchParams):Promise<ReportPage>{
 const kind=params.get('kind')??'production',from=params.get('from')??'',to=params.get('to')??'',q=searchText(params.get('q')??''),status=params.get('status')??'',part=searchText(params.get('part')??''),customer=searchText(params.get('customer')??''),kinds=reportKinds(access);
 if(!kinds.includes(kind as ReportKind))throw new RecordError(403,'Bu rapor için modül yetkiniz yok.');
 if(from&&!validISODate(from)||to&&!validISODate(to)||from&&to&&from>to)throw new RecordError(400,'Tarih aralığını kontrol edin.');
 if(q.length>200||status.length>100)throw new RecordError(400,'Filtre çok uzun.');
 const activity=kind==='activity',sales=kind==='quotes'||kind==='orders',stops=kind==='downtime';
 const table=activity?'workspace_activity':sales?'crm_quotes':'erp_work_orders';
 const detail=sales?",json_each(r.data,'$.lines') detail":stops?",json_each(r.data,'$.downtimes') detail":'';
 const at=activity?'r.started_at':stops?"json_extract(detail.value,'$.startedAt')":'r.updated_at';
 const state=activity?'r.status':stops?"CASE WHEN json_extract(detail.value,'$.endedAt') IS NULL THEN 'open' ELSE 'closed' END":'r.stage';
 const where=['r.owner=?',...(activity?[]:['r.deleted_at IS NULL'])],args:unknown[]=[access.ownerId];
 if(kind==='orders')where.push("json_extract(detail.value,'$.orderedQuantity')>0");
 if(kind==='quality')where.push("r.stage IN ('quality','completed')");
 if(activity&&!allowed(access,'users')){where.push('r.actor_id=?');args.push(access.member.id);}
 if(from){where.push(`${at}>=?`);args.push(new Date(from+'T00:00:00+03:00').toISOString());}
 if(to){where.push(`${at}<=?`);args.push(new Date(to+'T23:59:59.999+03:00').toISOString());}
 if(status){where.push(`${state}=?`);args.push(status);}
 const text=activity?"r.actor_name || ' ' || r.label || ' ' || r.target_label":`COALESCE(json_extract(r.data,'$.number'),'') || ' ' || COALESCE(json_extract(r.data,'$.partNo'),'') || ' ' || COALESCE(json_extract(r.data,'$.customer.name'),json_extract(r.data,'$.customerName'),'')${sales?" || ' ' || COALESCE(json_extract(detail.value,'$.partNo'),'')":stops?" || ' ' || COALESCE(json_extract(detail.value,'$.reason'),'') || ' ' || COALESCE(json_extract(detail.value,'$.note'),'') || ' ' || COALESCE(json_extract(detail.value,'$.actor.name'),'')":" || ' ' || COALESCE(json_extract(r.data,'$.qualityNote'),'')"}`;
 if(!activity&&part){const expr=sales?"json_extract(detail.value,'$.partNo')":"json_extract(r.data,'$.partNo')";where.push(`instr(${searchSQL(expr)},?)>0`);args.push(part);}
 if(!activity&&customer){where.push(`instr(${searchSQL("COALESCE(json_extract(r.data,'$.customer.name'),json_extract(r.data,'$.customerName'))")},?)>0`);args.push(customer);}
 if(q){where.push(`instr(${searchSQL(text)},?)>0`);args.push(q);}
 const query=`SELECT r.*,${at} AS report_at,${state} AS report_state${detail?',detail.value AS detail':''} FROM ${table} r${detail} WHERE ${where.join(' AND ')} ORDER BY ${at} DESC,r.id DESC${detail?',detail.key':''} LIMIT 5001`;
 const result=await db.prepare(query).bind(...args).all<Record<string,unknown>>();
 const rows:ReportRow[]=result.results.slice(0,5000).map(record=>{
 const d=activity?record:JSON.parse(String(record.data)),line=detail?JSON.parse(String(record.detail)):null;
 const row:ReportRow={id:String(record.id)+(line?':'+line.id:''),date:String(record.report_at),number:d.number??'',part:d.partNo??'',customer:d.customer?.name??d.customerName??'',status:String(record.report_state),quantity:d.quantity??0,accepted:d.accepted??0,rejected:d.rejected??0,scrap:(d.operations??[]).reduce((n:number,o:{scrap:number})=>n+o.scrap,0),minutes:(d.operations??[]).reduce((n:number,o:{actualMinutes:number})=>n+o.actualMinutes,0),amount:null,currency:d.currency??'',reason:'',actor:d.updatedBy?.name??''};
 if(activity)return {...row,number:String(d.target_label??''),reason:String(d.label),actor:String(d.actor_name)};
 if(sales){const quantity=kind==='orders'?line.orderedQuantity:line.quantity;return {...row,part:line.partNo,quantity,amount:quantity*line.unitPriceCents/100};}
 if(stops)return {...row,id:line.id,quantity:0,accepted:0,rejected:0,scrap:0,minutes:line.minutes??Math.max(0,Date.now()-Date.parse(line.startedAt))/60000,reason:(DOWNTIME_REASONS[line.reason as keyof typeof DOWNTIME_REASONS]??line.reason)+(line.note?' · '+line.note:''),actor:line.actor?.name??''};
 return {...row,reason:kind==='quality'?d.qualityNote??'':''};
 });
 return {rows,truncated:result.results.length>5000,generatedAt:new Date().toISOString(),kinds};
}
