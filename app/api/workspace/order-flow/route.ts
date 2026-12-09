import {context,json,failure} from '../../../../lib/crm-server';
import {listOrderFlows} from '../../../../lib/order-flow-store';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{const {db,access}=await context(request),params=new URL(request.url).searchParams;return json(await listOrderFlows(db,access,params.get('q')??'',params.get('cursor')??undefined));}
 catch(e){return failure(e);}
}
