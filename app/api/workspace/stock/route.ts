import {context,json,failure,boundedJSON} from '../../../../lib/crm-server';
import {allowed} from '../../../../lib/access';
import {RecordError} from '../../../../lib/crm-store';
import {movement,postMovement} from '../../../../lib/stock-ledger';
import {readStockMovements} from '../../../../lib/stock-traceability';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{
  const {db,ownerId}=await context(request,false,'erp');
  const q=(new URL(request.url).searchParams.get('q')??'').trim().slice(0,140);
  const lots=await db.prepare('SELECT b.*,EXISTS(SELECT 1 FROM held_lots h WHERE h.owner=b.owner AND h.lot=b.id) held FROM stock_balance b WHERE owner=? AND instr(lower(material||heat||rack||certificate),lower(?))>0 ORDER BY material,heat,rack LIMIT 200').bind(ownerId,q).all();
  const moves=await readStockMovements(db,ownerId,q);
  const jobs=await db.prepare("SELECT id,number,json_extract(data,'$.partNo') part FROM erp_work_orders WHERE owner=? AND deleted_at IS NULL AND (stage NOT IN ('cancelled','completed') OR id IN (SELECT job FROM stock_moves WHERE owner=? AND kind='reserve')) ORDER BY updated_at DESC LIMIT 200").bind(ownerId,ownerId).all();
  return json({lots:lots.results,moves,jobs:jobs.results});
 }catch(e){return failure(e);}
}
export async function POST(request:Request){
 try{
  const {db,access,ownerId,activity}=await context(request,true,'erp');
  if(!allowed(access,'editMaterial')||access.authMode==='temporary')throw new RecordError(403,'Stok hareketi yetkisi gerekli.');
  const body=movement.parse(await boundedJSON(request,4000));
  await activity.run({module:'production',action:'stock.'+body.kind,label:'Stok hareketi',targetId:body.lot},()=>postMovement(db,ownerId,access.member.id,body));
  return json({ok:true});
 }catch(e){return failure(e);}
}
