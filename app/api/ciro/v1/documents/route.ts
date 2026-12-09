import {context,json,failure} from '../../../../../lib/crm-server';
import {RecordError} from '../../../../../lib/crm-store';
import {reconcileOrder} from '../../../../../lib/financial-bridge';
import type {Quote} from '../../../../../lib/quote-domain';
export async function GET(r:Request){try{
 const {db,ownerId,access}=await context(r,false,'editAccounting');
 if(access.authMode==='temporary')throw new RecordError(403,'Muhasebe hesabıyla giriş yapın.');
 const orders=await db.prepare("SELECT data FROM crm_quotes WHERE owner=? AND deleted_at IS NULL AND EXISTS(SELECT 1 FROM json_each(data,'$.lines') WHERE json_extract(value,'$.orderedQuantity')>0)").bind(ownerId).all<{data:string}>();
 const shipped=await db.prepare("SELECT quote_id,line_id lineId,sum(quantity) quantity FROM erp_shipment_lines WHERE owner=? GROUP BY quote_id,line_id").bind(ownerId).all<{quote_id:string;lineId:string;quantity:number}>();
 const groups=new Map<string,typeof shipped.results>();for(const row of shipped.results){const a=groups.get(row.quote_id)??[];a.push(row);groups.set(row.quote_id,a);}
 const documents=await db.prepare("SELECT id,data FROM erp_shipments WHERE owner=? ORDER BY created_at").bind(ownerId).all<{id:string;data:string}>();
 return json({schema:'talas.muhasebe.v1',status:'entegrator-onayi-bekliyor',orders:orders.results.map(row=>{const q=JSON.parse(row.data) as Quote;return reconcileOrder(q,groups.get(q.id)??[]);}),shipments:documents.results.map(x=>JSON.parse(x.data))});
}catch(e){return failure(e);}}
