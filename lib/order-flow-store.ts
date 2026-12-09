import {allowed,type Access} from './access.ts';
import {RecordError} from './crm-store.ts';
import {orderFlow,type FlowJob,type ShippedLine} from './order-flow.ts';
import {searchSQL,searchText,readListCursor,listCursor} from './workspace-lists.ts';
import type {Quote} from './quote-domain.ts';

export async function listOrderFlows(db:D1Database,access:Access,query:string,cursor?:string){
 const sales=allowed(access,'quotes'),erp=allowed(access,'erp');
 if(!sales&&!erp)throw new RecordError(403,'İş akışı erişiminiz yok.');
 const key=searchText(query),scope=JSON.stringify(['flow',key]),after=readListCursor(cursor,scope);
 const where=['q.owner=?','q.deleted_at IS NULL'],params:unknown[]=[access.ownerId];
 if(!sales)where.push('EXISTS(SELECT 1 FROM erp_work_orders w WHERE w.owner=q.owner AND w.quote_id=q.id AND w.deleted_at IS NULL)');
 if(key){where.push(`instr(${searchSQL("q.number || ' ' || COALESCE(json_extract(q.data,'$.workOrder.number'),'') || ' ' || json_extract(q.data,'$.customer.name') || ' ' || COALESCE((SELECT group_concat(json_extract(l.value,'$.partNo'),' ') FROM json_each(q.data,'$.lines') l),'') || ' ' || COALESCE((SELECT group_concat(w.number,' ') FROM erp_work_orders w WHERE w.owner=q.owner AND w.quote_id=q.id AND w.deleted_at IS NULL),'')")},?)>0`);params.push(key);}
 if(after){where.push('(q.updated_at<? OR (q.updated_at=? AND q.id<?))');params.push(after.at,after.at,after.id);}
 const rows=(await db.prepare('SELECT q.id,q.number,q.data,q.updated_at FROM crm_quotes q WHERE '+where.join(' AND ')+' ORDER BY q.updated_at DESC,q.id DESC LIMIT 13').bind(...params).all<{id:string;number:string;data:string;updated_at:string}>()).results;
 const current=rows.slice(0,12),ids=JSON.stringify(current.map(r=>r.id));
 const [jobs,shipments]=await Promise.all([
 db.prepare('SELECT quote_id,data FROM erp_work_orders WHERE owner=? AND deleted_at IS NULL AND quote_id IN(SELECT value FROM json_each(?)) ORDER BY created_at,id').bind(access.ownerId,ids).all<{quote_id:string;data:string}>(),
 db.prepare('SELECT quote_id,line_id AS lineId,SUM(quantity) AS quantity FROM erp_shipment_lines WHERE owner=? AND quote_id IN(SELECT value FROM json_each(?)) GROUP BY quote_id,line_id').bind(access.ownerId,ids).all<ShippedLine&{quote_id:string}>()
 ]);
 const records=current.map(row=>orderFlow({...JSON.parse(row.data),id:row.id,number:row.number} as Quote,jobs.results.filter(j=>j.quote_id===row.id).map(j=>JSON.parse(j.data) as FlowJob),shipments.results.filter(s=>s.quote_id===row.id),access));
 const last=current.at(-1);
 return {records,cursor:rows.length>12&&last?listCursor(scope,last.updated_at,last.id):null};
}
