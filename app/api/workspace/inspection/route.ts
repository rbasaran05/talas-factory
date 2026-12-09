import {z} from 'zod';
import {boundedJSON,context,failure,json} from '../../../../lib/crm-server';
import {RecordError} from '../../../../lib/crm-store';
import {validISODate} from '../../../../lib/quote-domain';
const id=z.string().uuid(),name=z.string().trim().min(1).max(160);
const schema=z.discriminatedUnion('action',[
 z.object({action:z.literal('plan'),id,job:id,name,low:z.number().finite(),high:z.number().finite(),unit:name,lot:id.optional()}),
 z.object({action:z.literal('gauge'),id,job:id,name,expiry:z.string().refine(validISODate),certificate:name}),
 z.object({action:z.literal('read'),id,job:id,plan:id,gauge:id,value:z.number().finite(),note:name})
]);
export async function GET(r:Request){try{
 const {db,ownerId}=await context(r,false,'editQuality'),job=id.parse(new URL(r.url).searchParams.get('job'));
 const plans=await db.prepare('SELECT * FROM inspection_status WHERE owner=? AND job=? ORDER BY characteristic,id').bind(ownerId,job).all();
 const gauges=await db.prepare('SELECT id,name,certificate,expiry FROM inspection_gauge WHERE owner=? ORDER BY name,expiry DESC').bind(ownerId).all();
 const lots=await db.prepare("SELECT DISTINCT l.id,l.material,l.heat FROM stock_lots l JOIN stock_moves m ON m.owner=l.owner AND m.lot=l.id WHERE m.owner=? AND m.job=? AND m.kind='consume'").bind(ownerId,job).all();
 return json({plans:plans.results,gauges:gauges.results,lots:lots.results});
}catch(e){return failure(e);}}
export async function POST(r:Request){try{
 const {db,ownerId,access,activity}=await context(r,true,'editQuality'),v=schema.parse(await boundedJSON(r,4000));
 if(access.authMode==='temporary')throw new RecordError(403,'Kalite hesabı gerekli.');
 const active="EXISTS(SELECT 1 FROM erp_work_orders WHERE owner=? AND id=? AND deleted_at IS NULL AND stage='quality')";
 let op;
 if(v.action==='gauge')op=db.prepare('INSERT INTO inspection_gauge SELECT ?,?,?,?,? WHERE '+active).bind(ownerId,v.id,v.name,v.expiry,v.certificate,ownerId,v.job);
 else if(v.action==='plan'){
  if(v.low>v.high)throw new RecordError(422,'Alt sınır üst sınırı geçemez.');
  op=db.prepare('INSERT INTO inspection_plan SELECT ?,?,?,?,?,?,?,? WHERE '+active).bind(ownerId,v.id,v.job,v.name,v.low,v.high,v.unit,access.member.id,ownerId,v.job);
 }else op=db.prepare('INSERT INTO inspection_reading(owner,id,plan,gauge,value,note,actor) SELECT ?,?,?,?,?,?,? WHERE '+active+' AND EXISTS(SELECT 1 FROM inspection_plan WHERE owner=? AND id=? AND job=?)').bind(ownerId,v.id,v.plan,v.gauge,v.value,v.note,access.member.id,ownerId,v.job,ownerId,v.plan,v.job);
 await activity.run({module:'production',action:'inspection.'+v.action,label:'Muayene kaydı',targetId:v.job},async()=>{
 try{if(v.action==='plan'&&v.lot){
 const lot=v.lot;
 const result=await db.batch([op,db.prepare("INSERT INTO inspection_lot(owner,plan,lot) VALUES(?,?,(SELECT lot FROM stock_moves WHERE owner=? AND job=? AND kind='consume' AND lot=? LIMIT 1))").bind(ownerId,v.id,ownerId,v.job,lot)]);
 if(!result[0].meta.changes)throw new RecordError(409,'İş emri güncellendi.');
 }else if(!(await op.run()).meta.changes)throw new RecordError(409,'İş emri artık ölçüm girişine açık değil.');}
 catch(e){if(String(e).includes('CALIBRATION'))throw new RecordError(422,'Cihazın kalibrasyonu geçersiz.');if(/unique/i.test(String(e)))throw new RecordError(409,'Kayıt zaten var. Listeyi yenileyin.');throw e;}
 });return json({ok:true});
}catch(e){return failure(e);}}
