import {z} from 'zod';
import {boundedJSON,context,failure,json} from '../../../../lib/crm-server';
import {capacityDate,capacityID,capacityInput,type CapacityOperation,type CapacitySlot} from '../../../../lib/capacity-domain';
import {RecordError} from '../../../../lib/crm-store';
import {allowed,type Right} from '../../../../lib/access';
import {ERPStore} from '../../../../lib/erp-store';

export const dynamic='force-dynamic';

const OP_FIELDS="j.id AS job_id,j.number AS job_number,json_extract(j.data,'$.partNo') AS part_no,json_extract(o.value,'$.id') AS operation_id,json_extract(o.value,'$.name') AS operation_name";
const ACTIVE="j.deleted_at IS NULL AND j.stage IN ('planned','released','in_progress','on_hold')";
const bodySchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('save'),data:capacityInput}),
 z.object({action:z.literal('remove'),id:capacityID,revision:z.number().int().positive()}),
]);

export async function GET(request:Request){
 try{
  const {db,ownerId,access,store}=await context(request,false,'erp');
  const params=new URL(request.url).searchParams;
  const day=capacityDate.parse(params.get('day'));
  const days=z.coerce.number().int().min(1).max(31).parse(params.get('days')??7);
  const start=Date.parse(day+'T00:00:00+03:00'), end=start+days*86400000;
  const query=(params.get('q')??'').trim().slice(0,120);
  const readFiles=(['workshop','batch','quotes'] as Right[]).some(right=>allowed(access,right));
  const [slots,options,prefs]=await Promise.all([
   db.prepare(`SELECT s.*,j.stage,j.number AS job_number,json_extract(j.data,'$.partNo') AS part_no,
     COALESCE(json_extract(j.data,'$.customerName'),'') AS customer_name,j.quantity AS quantity,
     json_extract(o.value,'$.machine') AS machine_class,
     json_extract(line.value,'$.requestedDeliveryDate') AS requested_delivery_date,
     CASE WHEN ? THEN json_extract(line.value,'$.thumbnailAssetId') END AS thumbnail_id,
     CASE WHEN ? THEN json_extract(line.value,'$.modelAssetId') END AS model_id,
     CASE WHEN ? THEN json_extract(line.value,'$.drawingAssetIds') END AS drawing_ids,
     CASE WHEN s.invalidated=1 THEN 'Önceki rota operasyonu' ELSE COALESCE(json_extract(o.value,'$.name'),'Önceki rota operasyonu') END AS operation_name,
     (s.invalidated=1 OR o.value IS NULL) AS stale_operation
    FROM erp_capacity_slots s
    JOIN erp_work_orders j ON j.owner=s.owner AND j.id=s.job_id
    LEFT JOIN json_each(j.data,'$.operations') o ON json_extract(o.value,'$.id')=s.operation_id
    LEFT JOIN crm_quotes q ON q.owner=j.owner AND q.id=j.quote_id AND q.deleted_at IS NULL
    LEFT JOIN json_each(q.data,'$.lines') line ON json_extract(line.value,'$.id')=j.line_id
    WHERE s.owner=? AND j.deleted_at IS NULL AND j.stage<>'cancelled' AND s.start_at<? AND s.end_at>?
    ORDER BY s.machine_key,s.start_at LIMIT 501`)
    .bind(+readFiles,+readFiles,+readFiles,ownerId,end,start).all<CapacitySlot>(),
   db.prepare(`SELECT ${OP_FIELDS},json_extract(o.value,'$.machine') AS machine,json_extract(o.value,'$.plannedMinutes') AS planned_minutes,json_extract(o.value,'$.setupMinutes') AS setup_minutes,j.quantity AS quantity FROM erp_work_orders j, json_each(j.data,'$.operations') o
    WHERE j.owner=? AND ${ACTIVE} AND json_extract(o.value,'$.done') IS NOT 1
     AND instr(lower(j.number||' '||COALESCE(json_extract(j.data,'$.partNo'),'')),lower(?))>0
    ORDER BY j.updated_at DESC,j.id LIMIT 151`)
    .bind(ownerId,query).all<CapacityOperation>(),store.preferences()
  ]);
  return json({slots:slots.results.slice(0,500),options:options.results.slice(0,150),slotsTruncated:slots.results.length>500,optionsTruncated:options.results.length>150,start,end,machines:(prefs.value.physicalMachines??[]).map(({id,name,machine})=>({id,name,machine}))});
 }catch(e){return failure(e);}
}

export async function POST(request:Request){
 try{
  const {db,access,ownerId,activity}=await context(request,true,'erp');
  if(!allowed(access,'editPlanning')||access.authMode==='temporary')throw new RecordError(403,'Kapasite planını düzenleme yetkiniz yok.');
  const body=bodySchema.parse(await boundedJSON(request,5000));
  if(body.action==='remove'){
   await activity.run({module:'production',action:'capacity.remove',label:'Tezgâh planı kaldırıldı',targetId:body.id},async()=>{
    const result=await db.prepare('DELETE FROM erp_capacity_slots WHERE owner=? AND id=? AND revision=?').bind(ownerId,body.id,body.revision).run();
    if(result.meta.changes!==1)throw new RecordError(409,'Plan değişti. Listeyi yenileyip tekrar deneyin.');
   });
   return json({ok:true});
  }
  const data=body.data, job=await new ERPStore(db,access).get(data.jobId);
  const operation=job.operations.find(item=>item.id===data.operationId);
  if(!operation||operation.done||!['planned','released','in_progress','on_hold'].includes(job.stage))
   throw new RecordError(422,'Planlamak için açık bir iş emri ve tamamlanmamış operasyon seçin.');
  const machine=data.machine.replace(/\s+/g,' '), key=machine.normalize('NFKC').toLocaleLowerCase('tr-TR');
  await activity.run({module:'production',action:'capacity.save',label:'Tezgâh planı kaydedildi',targetId:job.id,targetLabel:job.number},async()=>{
   const planned="EXISTS (SELECT 1 FROM erp_work_orders WHERE owner=? AND id=? AND revision=? AND deleted_at IS NULL)";
   const statement=data.revision
    ?db.prepare(`UPDATE erp_capacity_slots SET machine=?,machine_key=?,start_at=?,end_at=?,revision=revision+1
      WHERE owner=? AND id=? AND revision=? AND job_id=? AND operation_id=? AND invalidated=0 AND ${planned}`)
      .bind(machine,key,data.start,data.end,ownerId,data.id,data.revision,job.id,operation.id,ownerId,job.id,job.revision)
    :db.prepare(`INSERT INTO erp_capacity_slots(owner,id,job_id,operation_id,machine,machine_key,start_at,end_at,revision)
      SELECT ?,?,?,?,?,?,?,?,1 WHERE ${planned}`)
      .bind(ownerId,data.id,job.id,operation.id,machine,key,data.start,data.end,ownerId,job.id,job.revision);
   const result=await statement.run();
   if(result.meta.changes!==1)throw new RecordError(409,'Plan veya iş emri değişti. Listeyi yenileyip tekrar deneyin.');
  });
  return json({ok:true});
 }catch(e){
  const detail=String(e);
  if(detail.includes('CAPACITY_OVERLAP'))return failure(new RecordError(409,'Aynı tezgâhta bu saat aralığında başka bir operasyon planlı.'));
  if(detail.includes('UNIQUE constraint failed: erp_capacity_slots'))return failure(new RecordError(409,'Bu operasyon zaten planlı. Mevcut kaydı açın.'));
  return failure(e);
 }
}
