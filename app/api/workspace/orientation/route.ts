import {z} from 'zod';
import {boundedJSON,context,failure,json} from '../../../../lib/crm-server';
import {RecordError} from '../../../../lib/crm-store';
import {canVisit,NAV_ITEMS,type AppView} from '../../../../lib/navigation';
import {emptyOrientation,type Orientation} from '../../../../lib/orientation';
import {allowed,type Access} from '../../../../lib/access';

export const dynamic='force-dynamic';

const revision=z.number().int().nonnegative();
const memberId=z.string().uuid();
const input=z.discriminatedUnion('action',[
 z.object({action:z.literal('member'),memberId}),
 z.object({action:z.literal('assign'),memberId,revision,assigned:z.boolean()}),
 z.object({action:z.literal('advance'),view:z.string().refine(id=>NAV_ITEMS.some(item=>item.id===id)),revision,status:z.enum(['completed','skipped'])}),
]);

function requireProfile(access:Access) {
 if(access.authMode!=='password')throw new RecordError(403,'Oryantasyon kaydı için kullanıcı hesabınızla giriş yapın.');
}

async function read(db:D1Database,owner:string,id:string):Promise<Orientation> {
 const row=await db.prepare('SELECT revision,data FROM workshop_orientation WHERE owner=? AND member_id=?')
  .bind(owner,id).first<{revision:number;data:string}>();
 return row?{...JSON.parse(row.data),revision:row.revision}:emptyOrientation;
}

async function write(db:D1Database,owner:string,id:string,prior:Orientation,data:Omit<Orientation,'revision'>){
 const next={...data,revision:prior.revision+1};
 const statement=prior.revision===0
  ?db.prepare('INSERT OR IGNORE INTO workshop_orientation(owner,member_id,revision,data) VALUES(?,?,?,?)')
    .bind(owner,id,next.revision,JSON.stringify(data))
  :db.prepare('UPDATE workshop_orientation SET revision=?,data=? WHERE owner=? AND member_id=? AND revision=?')
    .bind(next.revision,JSON.stringify(data),owner,id,prior.revision);
 if((await statement.run()).meta.changes!==1)throw new RecordError(409,'Oryantasyon kaydı değişti. Kaydı yenileyip tekrar deneyin.');
 return next;
}

export async function GET(request:Request){
 try{
  const {access,db,ownerId}=await context(request);
  requireProfile(access);
  return json({orientation:await read(db,ownerId,access.member.id)});
 }catch(error){return failure(error);}
}

export async function POST(request:Request){
 try{
  const {access,db,ownerId,activity}=await context(request,true);
  requireProfile(access);
  const body=input.parse(await boundedJSON(request,4000));
  if(body.action==='advance'){
   const view=body.view as AppView;
   if(!canVisit(access,view))throw new RecordError(403,'Bu bölüm için yetkiniz yok.');
   const prior=await read(db,ownerId,access.member.id);
   if(!prior.assigned||prior.revision!==body.revision)throw new RecordError(409,'Oryantasyon kaydı değişti. Kaydı yenileyip tekrar deneyin.');
   const completed=prior.completed.filter(id=>id!==view);
   const skipped=prior.skipped.filter(id=>id!==view);
   (body.status==='completed'?completed:skipped).push(view);
   return json({orientation:await write(db,ownerId,access.member.id,prior,{assigned:true,completed,skipped})});
  }
  if(!allowed(access,'users'))throw new RecordError(403,'Kullanıcı yönetimi yetkiniz yok.');
  if(!await db.prepare('SELECT id FROM workshop_members WHERE owner=? AND id=?').bind(ownerId,body.memberId).first())
   throw new RecordError(404,'Kullanıcı profili bulunamadı.');
  const prior=await read(db,ownerId,body.memberId);
  if(body.action==='member')return json({orientation:prior});
  if(prior.revision!==body.revision)throw new RecordError(409,'Oryantasyon kaydı değişti. Kaydı yenileyip tekrar deneyin.');
  return json({orientation:await activity.run({
   module:'users',action:'orientation.assign',targetId:body.memberId,
   label:body.assigned?'Kullanıcı oryantasyonu atandı / sıfırlandı':'Kullanıcı oryantasyonu kaldırıldı',
  },()=>write(db,ownerId,body.memberId,prior,{assigned:body.assigned,completed:[],skipped:[]}))});
 }catch(error){return failure(error);}
}
