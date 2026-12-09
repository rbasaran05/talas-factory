import {context,failure,json} from '../../../../lib/crm-server';
import {bindings} from '../../../../lib/platform/runtime';
export async function GET(r:Request){try{
 const {db,ownerId}=await context(r,false,'users'),env=bindings() as unknown as {backupStatus?:()=>Promise<{ok:boolean;at:string}|null>};
 const reversals=await db.prepare("SELECT count(*) n FROM reversal_requests WHERE owner=? AND status='pending'").bind(ownerId).first<number>('n');
 const quality=await db.prepare("SELECT id,number FROM erp_work_orders WHERE owner=? AND stage='quality' AND deleted_at IS NULL AND json_extract(data,'$.dueDate')<date('now','+3 hours') ORDER BY updated_at LIMIT 100").bind(ownerId).all();
 return json({backup:env.backupStatus?await env.backupStatus():undefined,reversals,quality:quality.results});
}catch(e){return failure(e);}}
