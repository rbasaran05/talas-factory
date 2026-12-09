import {context,json,failure,boundedJSON} from '../../../../lib/crm-server';
import {RecordError} from '../../../../lib/crm-store';
import {canManageData} from '../../../../lib/data-center-policy';
import {RecycleStore} from '../../../../lib/recycle-store';

export const dynamic='force-dynamic';
async function storeFor(request:Request,write=false){
 const c=await context(request,write,'deleteRecords');
 if(!canManageData(c.access))throw new RecordError(403,'Veri yönetimi için bir yönetici hesabıyla giriş yapın.');
 return new RecycleStore(c.db,c.access);
}
export async function GET(request:Request){
 try{const store=await storeFor(request),params=new URL(request.url).searchParams,kind=params.get('kind');return json(kind?{records:await store.records(kind,params.get('q')??'')}:await store.page());}catch(e){return failure(e);}
}
export async function POST(request:Request){
 try{
  const store=await storeFor(request,true),body=await boundedJSON(request,10000);
  if(body?.action==='preview')return json(await store.preview(body.kind,body.id,body.revision));
  if(body?.action==='retention')await store.retention(body.days);
  else if(body?.action==='restore')await store.restore(body.kind,body.id,body.revision);
  else if((body?.action==='archive'||body?.action==='delete')&&body.confirmed===true)await store.remove(body.kind,body.id,body.revision);
  else return json({error:'İşlem geçersiz veya onay eksik.'},422);
  return json(await store.page());
 }catch(e){return failure(e);}
}
