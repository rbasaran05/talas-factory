import {allowed} from '../../../../lib/access';
import {companyHistory,shipmentRecordDate} from '../../../../lib/company-history';
import {context,failure,json} from '../../../../lib/crm-server';
import {RecordError} from '../../../../lib/crm-store';
import type {Quote} from '../../../../lib/quote-domain';
import {idSchema} from '../../../../lib/quote-validation';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{
  const {access,db,ownerId,store}=await context(request,false,'companies');
  const id=new URL(request.url).searchParams.get('id');
  if(!id){
   const counts=await db.prepare(`SELECT q.customer_id as id,count(*) as quotes,sum(CASE WHEN q.stage IN ('ordered','completed','invoiced','awaiting_payment','paid') AND EXISTS(SELECT 1 FROM json_each(q.data,'$.lines') l WHERE CAST(json_extract(l.value,'$.orderedQuantity') AS INTEGER)>0) THEN 1 ELSE 0 END) as orders
    FROM crm_quotes q JOIN crm_companies c ON c.owner=q.owner AND c.id=q.customer_id AND c.deleted_at IS NULL
    WHERE q.owner=? AND q.deleted_at IS NULL GROUP BY q.customer_id`).bind(ownerId).all<{id:string;quotes:number;orders:number}>();
   return json({counts:Object.fromEntries(counts.results.map(({id,...counts})=>[id,counts]))});
  }
  const companyId=idSchema.parse(id);await store.company(companyId);
  const canFinance=access.authMode!=='temporary'&&allowed(access,'editAccounting');
  type QuoteRow={id:string;stage:Quote['stage'];data:string};
  type ShipRow={quote_id:string;line_id:string;created_at:string;quantity:number};
  const [quotes,shipment]=await Promise.all([
   db.prepare('SELECT id,stage,data FROM crm_quotes WHERE owner=? AND customer_id=? AND deleted_at IS NULL LIMIT 2001').bind(ownerId,companyId).all<QuoteRow>(),
   db.prepare(`SELECT l.quote_id,l.line_id,h.created_at,l.quantity FROM erp_shipment_lines l
    JOIN erp_shipments h ON h.owner=l.owner AND h.id=l.shipment_id AND h.quote_id=l.quote_id
    JOIN crm_quotes q ON q.owner=l.owner AND q.id=l.quote_id AND q.deleted_at IS NULL
    WHERE l.owner=? AND q.customer_id=? AND json_extract(h.data,'$.reversedAt') IS NULL LIMIT 20001`).bind(ownerId,companyId).all<ShipRow>(),
  ]);
  if(quotes.results.length>2000||shipment.results.length>20000)throw new RecordError(422,'Firma geçmişi tek seferde görüntülenemeyecek kadar büyük.');
  const inputs=quotes.results.map(({id,stage,data})=>{const q=JSON.parse(data) as Quote;return {id,stage,currency:q.currency,lines:q.lines,invoices:canFinance?q.invoices:[]};});
  const events=shipment.results.map(r=>({quoteId:r.quote_id,lineId:r.line_id,quantity:r.quantity,date:shipmentRecordDate(r.created_at)}));
  return json(companyHistory(inputs,events,canFinance));
 }catch(e){return failure(e);}
}
