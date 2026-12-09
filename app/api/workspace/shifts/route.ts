import {z} from 'zod';
import {capacityDate} from '../../../../lib/capacity-domain';
import {capacityRisks} from '../../../../lib/shift-capacity';
import {context,boundedJSON,failure,json} from '../../../../lib/crm-server';
import {RecordError} from '../../../../lib/crm-store';
export async function GET(r:Request){try{
 const {db,ownerId}=await context(r,false,'editPlanning'),day=capacityDate.parse(new URL(r.url).searchParams.get('day'));
 const start=Date.parse(day+'T00:00:00+03:00'),end=start+86400000;
 const shifts=await db.prepare('SELECT machine,day,minutes,revision FROM machine_shifts WHERE owner=? AND day=?').bind(ownerId,day).all<{machine:string;day:string;minutes:number;revision:number}>();
 const slots=await db.prepare("SELECT s.machine,max(s.start_at,?) start_at,min(s.end_at,?) end_at,j.number FROM erp_capacity_slots s JOIN erp_work_orders j ON j.owner=s.owner AND j.id=s.job_id WHERE s.owner=? AND s.start_at<? AND s.end_at>? AND s.invalidated=0 AND j.stage<>'cancelled' AND j.deleted_at IS NULL").bind(start,end,ownerId,end,start).all<{machine:string;start_at:number;end_at:number;number:string}>();
 return json({shifts:shifts.results,risks:capacityRisks(slots.results,shifts.results),slots:slots.results});
}catch(e){return failure(e);}}
export async function POST(r:Request){try{
 const {db,ownerId,access,activity}=await context(r,true,'editPlanning');if(access.authMode==='temporary')throw new RecordError(403,'Planlama hesabı gerekli.');
 const v=z.object({machine:z.string().trim().min(1).max(100),day:capacityDate,minutes:z.number().int().min(0).max(1440),revision:z.number().int().nonnegative()}).parse(await boundedJSON(r,1000));
 await activity.run({module:'production',action:'shift.save',label:'Tezgâh vardiya kapasitesi kaydedildi'},async()=>{
 const result=await db.prepare(`INSERT INTO machine_shifts(owner,machine,day,minutes,revision,actor) SELECT ?,?,?,?,1,? WHERE ?=0 OR EXISTS(SELECT 1 FROM machine_shifts WHERE owner=? AND machine=? AND day=? AND revision=?) ON CONFLICT(owner,machine,day) DO UPDATE SET minutes=excluded.minutes,actor=excluded.actor,revision=machine_shifts.revision+1 WHERE machine_shifts.revision=?`).bind(ownerId,v.machine.toLocaleLowerCase('tr-TR'),v.day,v.minutes,access.member.id,v.revision,ownerId,v.machine.toLocaleLowerCase('tr-TR'),v.day,v.revision,v.revision).run();if(!result.meta.changes)throw new RecordError(409,'Vardiya başka kullanıcıda değişti.');
 });return json({ok:true});
}catch(e){return failure(e);}}
