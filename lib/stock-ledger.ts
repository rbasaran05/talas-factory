import {z} from 'zod';
import {RecordError} from './crm-store.ts';
const caption=z.string().trim().min(1).max(140);
export const movement=z.object({
 id:z.string().uuid(),lot:z.string().uuid(),kind:z.enum(['receipt','reserve','consume','release','gain','loss']),
 qty:z.number().int().positive().max(1e12),job:z.string().uuid().or(z.literal('')),note:z.string().trim().min(1).max(500),
 card:z.object({material:caption,heat:caption,rack:caption,certificate:z.string().trim().max(140),unit:z.enum(['kg','adet','m'])}).optional()
}).strict();
export async function postMovement(db:D1Database,owner:string,actor:string,raw:unknown){
 const v=movement.parse(raw), jobBound=['reserve','consume','release'].includes(v.kind);
 if(jobBound!==Boolean(v.job)||v.card&&v.kind!=='receipt')throw new RecordError(422,'Hareket türüne uygun iş emri seçin.');
 async function replay(){
  const prior=await db.prepare('SELECT lot,kind,qty,job,note,actor FROM stock_moves WHERE owner=? AND id=?').bind(owner,v.id).first();
  if(prior&&Object.entries(prior).some(([k,x])=>x!==(k==='actor'?actor:v[k as keyof typeof v])))throw new RecordError(409,'İşlem numarası başka bir harekette kullanıldı.');
  return !!prior;
 }
 if(await replay())return;
 const card=v.card??await db.prepare('SELECT unit FROM stock_lots WHERE owner=? AND id=?').bind(owner,v.lot).first<{unit:string}>();
 if(!card||card.unit==='adet'&&v.qty%1000)throw new RecordError(422,'Geçerli lot ve birime uygun miktar gerekli.');
 const statements=[];
 if(v.card)statements.push(db.prepare('INSERT INTO stock_lots(owner,id,material,heat,rack,certificate,unit) VALUES(?,?,?,?,?,?,?)').bind(owner,v.lot,v.card.material,v.card.heat,v.card.rack,v.card.certificate,v.card.unit));
 statements.push(db.prepare(`INSERT INTO stock_moves(owner,id,lot,kind,job,qty,actor,note)
 VALUES(?,?,?,?,CASE WHEN ?='' OR EXISTS(SELECT 1 FROM erp_work_orders WHERE owner=? AND id=? AND deleted_at IS NULL AND (stage<>'cancelled' OR ?='release')) THEN ? ELSE NULL END,?,?,?)`).bind(owner,v.id,v.lot,v.kind,v.job,owner,v.job,v.kind,v.job,v.qty,actor,v.note));
 try{await db.batch(statements);}catch(e){if(await replay())return;
 if(/STOCK_BALANCE|STOCK_RESERVATION/.test(String(e)))throw new RecordError(409,'Kullanılabilir stok veya bu işe ayrılmış miktar yetersiz.');
 if(/constraint|unique/i.test(String(e)))throw new RecordError(409,'Lot zaten kayıtlı veya iş emri geçersiz. Listeyi yenileyin.');
 throw e;}
}
