import {context,json,failure} from '../../../../lib/crm-server';
import {capacityDate} from '../../../../lib/capacity-domain';
import {allowed} from '../../../../lib/access';
import {RecordError} from '../../../../lib/crm-store';
export async function GET(r:Request){try{
 const {db,ownerId,access}=await context(r,false,'erp');if(!allowed(access,'editPlanning'))throw new RecordError(403,'Planlama yetkisi gerekli.');
 const p=new URL(r.url).searchParams,from=capacityDate.parse(p.get('from')),to=capacityDate.parse(p.get('to'));
 const start=Date.parse(from+'T00:00:00+03:00'),end=Date.parse(to+'T00:00:00+03:00')+86400000;
 if(end<=start||end-start>366*86400000)throw new RecordError(422,'En fazla bir yıllık dönem seçin.');
 const delivery=await db.prepare(`WITH commitments AS(
 SELECT j.quote_id,j.line_id,j.number,json_extract(j.data,'$.partNo') part,json_extract(j.data,'$.dueDate') due,j.quantity,
 coalesce((SELECT SUM(s.quantity) FROM erp_shipment_lines s JOIN erp_shipments h ON h.owner=s.owner AND h.id=s.shipment_id
 JOIN erp_work_orders w ON w.owner=s.owner AND w.id=s.job_id WHERE s.owner=j.owner AND (s.job_id=j.id OR json_extract(w.data,'$.rework.rootJobId')=j.id)
 AND date(h.created_at,'+3 hours')<=json_extract(j.data,'$.dueDate')),0) timely
 FROM erp_work_orders j WHERE j.owner=? AND j.stage<>'cancelled' AND j.deleted_at IS NULL AND json_extract(j.data,'$.rework') IS NULL
 AND json_extract(j.data,'$.dueDate') BETWEEN ? AND ? AND json_extract(j.data,'$.dueDate')<=date('now','+3 hours'))
 SELECT quote_id,line_id,part,MAX(due) due,SUM(quantity) quantity,SUM(MIN(quantity,timely)) timely,MIN(timely>=quantity) onTime FROM commitments GROUP BY quote_id,line_id ORDER BY due,part`).bind(ownerId,from,to).all();
 const slots=await db.prepare(`SELECT j.number,s.machine,MAX(0,MIN(end_at,?)-MAX(start_at,?))/60000.0 minutes FROM erp_capacity_slots s
 JOIN erp_work_orders j ON j.owner=s.owner AND j.id=s.job_id WHERE s.owner=? AND j.deleted_at IS NULL AND j.stage<>'cancelled' AND invalidated=0 AND start_at<? AND end_at>? ORDER BY s.machine,start_at`).bind(end,start,ownerId,end,start).all();
 const orders=await db.prepare(`SELECT q.number,json_extract(l.value,'$.partNo') part,json_extract(l.value,'$.orderedQuantity')-coalesce((SELECT sum(s.quantity) FROM erp_shipment_lines s WHERE s.owner=q.owner AND s.quote_id=q.id AND s.line_id=json_extract(l.value,'$.id')),0) remaining FROM crm_quotes q,json_each(q.data,'$.lines') l WHERE q.owner=? AND q.deleted_at IS NULL AND q.stage<>'cancelled' AND remaining>0 ORDER BY q.number,part`).bind(ownerId).all();
 const shift=await db.prepare('SELECT sum(minutes) available FROM machine_shifts WHERE owner=? AND day BETWEEN ? AND ?').bind(ownerId,from,to).first<{available:number|null}>();
 return json({shiftMinutes:shift?.available??null,delivery:delivery.results,slots:slots.results,orders:orders.results});
}catch(e){return failure(e);}}
