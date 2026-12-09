import {context,json,boundedJSON,failure} from '../../../../lib/crm-server';
import {ReversalStore} from '../../../../lib/reversal-store';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{const {db,access}=await context(request),store=new ReversalStore(db,access),p=new URL(request.url).searchParams;
  return json(p.has('kind')?await store.options(p.get('kind'),p.get('q')??''):await store.page());
 }catch(e){return failure(e);}
}
export async function POST(request:Request){
 try{const {db,access}=await context(request,true),store=new ReversalStore(db,access),body=await boundedJSON(request,5000);
  if(body.action==='request')return json(await store.request(body.data),201);
  if(body.action==='review')return json(await store.review(body.data));
  return json({error:'İşlem geçersiz.'},422);
 }catch(e){return failure(e);}
}
