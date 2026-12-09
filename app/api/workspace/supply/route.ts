import {z} from 'zod';
import {allowed} from '../../../../lib/access';
import {context,boundedJSON,failure,json} from '../../../../lib/crm-server';
import {RecordError} from '../../../../lib/crm-store';
import {supplyAction,applyCase} from '../../../../lib/supply-case';
export const dynamic='force-dynamic';
export async function GET(r:Request){
 try{const {ownerId,db,access}=await context(r,false,'editPlanning');if(!allowed(access,'erp'))throw new RecordError(403,'Üretim modülü yetkisi gerekli.');
 const rows=await db.prepare('SELECT record,max(revision) revision,state FROM supply_events WHERE owner=? GROUP BY record ORDER BY max(rowid) DESC LIMIT 250').bind(ownerId).all<{record:string;revision:number;state:string}>();
 return json(rows.results.map(x=>({...x,state:JSON.parse(x.state)})));
 }catch(e){return failure(e);}
}
export async function POST(r:Request){
 try{const {ownerId,access,db,activity}=await context(r,true,'editPlanning');
 if(access.authMode==='temporary'||!allowed(access,'erp'))throw new RecordError(403,'Planlama hesabı gerekli.');
 const v=z.object({record:z.string().uuid(),id:z.string().uuid(),revision:z.number().int().nonnegative(),event:supplyAction}).parse(await boundedJSON(r,4000));
 const serialized=JSON.stringify(v.event);
 const old=await db.prepare('SELECT * FROM supply_events WHERE owner=? AND id=?').bind(ownerId,v.id).first();
 if(old){if(old.record===v.record&&old.event===serialized&&old.actor===access.member.id)return json({ok:true});throw new RecordError(409,'İşlem kimliği kullanılmış.');}
 const current=await db.prepare('SELECT state,revision FROM supply_events WHERE owner=? AND record=? ORDER BY revision DESC LIMIT 1').bind(ownerId,v.record).first<{state:string;revision:number}>();
 if(v.revision!==(current?.revision??0))throw new RecordError(409,'Kayıt değişti. Yenileyin.');
 if(v.event.action==='request'&&v.event.sourceJob){
 const active=await db.prepare("SELECT 1 FROM erp_work_orders WHERE owner=? AND id=? AND deleted_at IS NULL AND stage NOT IN ('completed','cancelled')").bind(ownerId,v.event.sourceJob).first();if(!active)throw new RecordError(409,'Malzeme ihtiyacı bulunan açık iş emri gerekli.');
 }
 if(v.event.action==='send'){
  const pair=await db.prepare("SELECT 1 FROM erp_work_orders j,stock_lots l WHERE j.owner=? AND j.id=? AND j.deleted_at IS NULL AND j.stage<>'cancelled' AND l.owner=j.owner AND l.id=?").bind(ownerId,v.event.job,v.event.lot).first();
  if(!pair)throw new RecordError(422,'İş emri ve kaynak lotu seçin.');
 }
 let next;try{next=applyCase(current?JSON.parse(current.state):null,v.event);}catch(e){throw new RecordError(422,(e as Error).message);}
 await activity.run({module:'production',action:'supply.'+v.event.action,label:'Tedarik işlemi',targetId:v.record},async()=>{
 try{const batch=[];
 if(v.event.action==='receive'&&next.type==='purchase'&&v.event.accepted>0){
  const card=v.event.warehouse;if(!card)throw new RecordError(422,'Mal kabul için ergitme ve depo / raf girin.');
  const fields=[ownerId,next.name,card.heat,card.rack,next.unit??'adet'];
  const key='owner=? AND material=? AND heat=? AND rack=? AND unit=?';
  batch.push(db.prepare('INSERT INTO stock_lots(owner,id,material,heat,rack,unit,certificate) VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner,material,heat,rack,unit) DO NOTHING').bind(ownerId,crypto.randomUUID(),...fields.slice(1),card.certificate));
  batch.push(db.prepare('INSERT INTO stock_moves(owner,id,lot,kind,job,qty,actor,note) VALUES(?,?,(SELECT id FROM stock_lots WHERE '+key+" AND certificate=?),'receipt','',?,?,?)").bind(ownerId,v.id,...fields,card.certificate,Math.round(v.event.accepted*1000),access.member.id,v.event.reference));
 }
 batch.push(db.prepare('INSERT INTO supply_events(owner,record,revision,id,actor,event,state) VALUES(?,?,?,?,?,?,?)').bind(ownerId,v.record,v.revision+1,v.id,access.member.id,serialized,JSON.stringify(next)));await db.batch(batch);}
 catch(e){if(String(e).includes('PENDING_REQUEST'))throw new RecordError(409,'Bu iş ve malzeme için açık talep var. Satın alma ve fason ekranından devam edin.');if(String(e).includes('OUTSIDE_CAPACITY'))throw new RecordError(422,'İşin sarf lotu karantinasız olmalı ve toplam dışarıdaki miktar iş adedini aşmamalı.');if(/unique|constraint/i.test(String(e)))throw new RecordError(409,'Kayıt başka bir işlemle güncellendi. Yenileyin.');throw e;}
 });
 return json({ok:true});
 }catch(e){return failure(e);}
}
